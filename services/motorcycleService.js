const axios = require('axios');
const fs = require('fs');
const path = require('path');

const API_URL = 'https://api.api-ninjas.com/v1/motorcycles';
const UNSPLASH_URL = 'https://api.unsplash.com';
const PIXABAY_URL = 'https://pixabay.com/api/';

const manufacturers = [
    'Aprilia',
    'BMW',
    'Ducati',
    'Honda',
    'Kawasaki',
    'Suzuki',
    'Triumph',
    'Yamaha'
];

const MOTORCYCLES_PER_MANUFACTURER = 5;
const CACHE_FILE = path.join(__dirname, 'motorcycle-image-cache.json');
const UNSPLASH_COOLDOWN_MS = 60 * 60 * 1000;

let imageCache = {};

try {
    if (fs.existsSync(CACHE_FILE)) {
        imageCache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
    }
} catch (error) {
    console.log('Could not load image cache:', error.message);
    imageCache = {};
}

function saveImageCache() {
    try {
        fs.writeFileSync(
            CACHE_FILE,
            JSON.stringify(imageCache, null, 2),
            'utf8'
        );
    } catch (error) {
        console.log('Could not save image cache:', error.message);
    }
}

function cleanName(value) {
    return String(value || '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
}

function getCacheKey(bike) {
    return `unsplash-v1-${cleanName(bike.make)}-${cleanName(bike.model)}-${bike.year || ''}`;
}

function normaliseCacheEntry(entry) {
    if (!entry) return null;

    if (typeof entry === 'string' && entry.startsWith('http')) {
        return {
            image: entry,
            photographer: null,
            photographerUrl: null,
            photoUrl: null,
            downloadLocation: null,
            id: null,
            provider: 'unsplash'
        };
    }

    if (typeof entry === 'object' && entry.image) {
        // Only display Pixabay entries created by the stricter matcher below.
        if (entry.provider === 'pixabay' && entry.verified !== true) {
            return null;
        }

        return {
            provider: entry.provider || 'unsplash',
            photographer: null,
            photographerUrl: null,
            photoUrl: null,
            downloadLocation: null,
            id: null,
            ...entry
        };
    }

    return null;
}

// Retrieve only model-specific images; never reuse manufacturer-wide photos.
function getCachedImage(bike) {
    if (!bike || !bike.make || !bike.model) {
        return null;
    }

    const make = cleanName(bike.make);
    const model = cleanName(bike.model);
    const year = bike.year ? String(bike.year) : '';

    // Deliberately use model-specific cache entries only. Manufacturer images
    // can be unrelated to the model and should not be reused across cards.
    const modelKeys = [
        `unsplash-v1-${make}-${model}-${year}`,
        `unsplash-v1-${make}-${model}`,
        `v3-${make}-${model}-${year}`,
        `v3-${make}-${model}`,
        `v2-${make}-${model}-${year}`,
        `v2-${make}-${model}`
    ];

    for (const key of modelKeys) {
        const cached = normaliseCacheEntry(imageCache[key]);

        if (cached) {
            return cached;
        }
    }

    return null;
}

function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function getUnsplashHeaders() {
    if (!process.env.UNSPLASH_ACCESS_KEY) {
        throw new Error('UNSPLASH_ACCESS_KEY is missing from .env');
    }

    return {
        Authorization: `Client-ID ${process.env.UNSPLASH_ACCESS_KEY}`,
        'Accept-Version': 'v1'
    };
}

function getVehicleTerms(bike) {
    const model = String(bike.model || '').toLowerCase();

    // Yamaha Grizzly is an ATV, not a bear or a road motorcycle.
    if (/grizzly|kodiak|r.?aptor|king.?quad|atv|quad/.test(model)) {
        return ['atv', 'quad', 'four wheeler'];
    }

    if (/scooter|aerox|fascino|delight|vespa/.test(model)) {
        return ['scooter', 'motorcycle', 'motorbike'];
    }

    return ['motorcycle', 'motorbike', 'motorcycle'];
}

const IRRELEVANT_IMAGE_TERMS = [
    'bear', 'wildlife', 'animal', 'forest', 'nature',
    'portrait', 'person', 'people', 'food', 'building',
    'car', 'truck', 'bus', 'boat', 'airplane'
];

function hasVehicleEvidence(text, bike) {
    const description = String(text || '').toLowerCase();
    const compact = cleanName(description);
    const terms = getVehicleTerms(bike);

    if (IRRELEVANT_IMAGE_TERMS.some(term => {
        return new RegExp(`\\\\b${term}\\\\b`, 'i').test(description);
    })) {
        return false;
    }

    return terms.some(term => {
        return compact.includes(cleanName(term));
    });
}

function hasModelEvidence(text, bike) {
    const description = cleanName(text);
    const make = cleanName(bike.make);
    const model = cleanName(bike.model);

    const makeMatch = make.length >= 3 && description.includes(make);
    const modelMatch = model.length >= 3 && description.includes(model);

    return makeMatch || modelMatch;
}

async function searchUnsplash(bike) {
    const vehicleTerms = getVehicleTerms(bike);
    const query = `${bike.make} ${bike.model} ${vehicleTerms[0]}`;

    const response = await axios.get(
        `${UNSPLASH_URL}/search/photos`,
        {
            params: {
                query,
                per_page: 20,
                orientation: 'landscape',
                content_filter: 'high'
            },
            headers: getUnsplashHeaders(),
            timeout: 20000
        }
    );

    const photos = response.data.results || [];
    if (!photos.length) return null;

    const candidates = photos.map(photo => {
        const text = [
            photo.alt_description,
            photo.description,
            ...(photo.tags || []).map(tag => tag.title)
        ].filter(Boolean).join(' ');

        const vehicleMatch = hasVehicleEvidence(text, bike);
        const modelMatch = hasModelEvidence(text, bike);

        return { photo, vehicleMatch, modelMatch };
    }).filter(item => item.vehicleMatch && item.modelMatch);

    if (!candidates.length) return null;

    const selected = candidates[0].photo;
    if (!selected.urls || !selected.urls.regular) return null;

    return {
        id: selected.id,
        image: selected.urls.regular,
        photographer: selected.user?.name || 'Unknown photographer',
        photographerUrl: selected.user?.links?.html || 'https://unsplash.com',
        photoUrl: selected.links?.html || 'https://unsplash.com',
        downloadLocation: selected.links?.download_location || null,
        provider: 'unsplash',
        verified: true
    };
}

// Pixabay backup image search.
async function searchPixabay(bike) {
    if (!process.env.PIXABAY_API_KEY) {
        console.log('Pixabay fallback skipped: PIXABAY_API_KEY is missing from .env');
        return null;
    }

    const vehicleTerms = getVehicleTerms(bike);
    const query = `${bike.make} ${bike.model} ${vehicleTerms[0]}`;

    const response = await axios.get(PIXABAY_URL, {
        params: {
            key: process.env.PIXABAY_API_KEY,
            q: query,
            image_type: 'photo',
            orientation: 'horizontal',
            safesearch: 'true',
            per_page: 30
        },
        timeout: 20000
    });

    const hits = response.data.hits || [];
    if (!hits.length) return null;

    const candidates = hits.map(hit => {
        const text = [hit.tags, hit.pageURL].filter(Boolean).join(' ');
        const vehicleMatch = hasVehicleEvidence(text, bike);
        const modelMatch = hasModelEvidence(text, bike);

        return { hit, vehicleMatch, modelMatch };
    }).filter(item => item.vehicleMatch && item.modelMatch);

    if (!candidates.length) {
        console.log(`No sufficiently relevant Pixabay image: ${bike.make} ${bike.model}`);
        return null;
    }

    const selected = candidates[0].hit;
    const image = selected.largeImageURL || selected.webformatURL;
    if (!image) return null;

    return {
        id: String(selected.id || ''),
        image,
        photographer: selected.user || 'Pixabay contributor',
        photographerUrl: selected.user
            ? `https://pixabay.com/users/${encodeURIComponent(selected.user)}-${selected.user_id || ''}/`
            : 'https://pixabay.com/',
        photoUrl: selected.pageURL || 'https://pixabay.com/',
        downloadLocation: null,
        provider: 'pixabay',
        verified: true
    };
}

// Try Unsplash first, then automatically fall back to Pixabay.
async function searchMotorcycleImage(bike) {
    if (Date.now() >= unsplashCooldownUntil) {
        try {
            const image = await searchUnsplash(bike);

            if (image) return image;

        } catch (error) {
            const status = error.response?.status;
            const errorDetails = error.response?.data || error.message || '';

            const rateLimited =
                status === 429 ||
                /rate.?limit/i.test(String(errorDetails));

            if (rateLimited) {
                unsplashCooldownUntil = Date.now() + UNSPLASH_COOLDOWN_MS;

                console.log(
                    'Unsplash rate limit reached. Using Pixabay fallback for 60 minutes.'
                );
            } else {
                console.log(
                    'Unsplash search error; trying Pixabay:',
                    error.message
                );
            }
        }
    }

    try {
        const image = await searchPixabay(bike);

        if (image) return image;

        console.log(
            `No Pixabay image found: ${bike.make} ${bike.model}`
        );

    } catch (error) {
        console.log(
            'Pixabay search error:',
            error.response?.data || error.message
        );
    }

    return null;
}

// Background image search queue.
const imageQueue = [];
const queuedBikes = new Set();

let imageWorkerRunning = false;
let lastImageRequest = 0;
let unsplashCooldownUntil = 0;

async function processImageQueue() {
    if (imageWorkerRunning) return;

    imageWorkerRunning = true;

    while (imageQueue.length > 0) {
        const task = imageQueue.shift();
        const key = getCacheKey(task.bike);

        try {
            // Do not search again if a valid model-specific image is already cached.
            if (getCachedImage(task.bike)) {
                queuedBikes.delete(key);
                continue;
            }

            // Space Unsplash requests out to avoid exhausting its API allowance.
            // Pixabay is used immediately if Unsplash is in its cooldown.
            if (Date.now() >= unsplashCooldownUntil) {
                const minimumDelay = 75000;
                const elapsed = Date.now() - lastImageRequest;

                if (elapsed < minimumDelay) {
                    await wait(minimumDelay - elapsed);
                }

                lastImageRequest = Date.now();
            }

            const imageData = await searchMotorcycleImage(task.bike);

            if (imageData) {
                imageCache[key] = imageData;
                saveImageCache();

                console.log(
                    `${imageData.provider || 'Image provider'} image found: ${task.bike.make} ${task.bike.model}`
                );
            } else {
                console.log(
                    `No image found from available providers: ${task.bike.make} ${task.bike.model}`
                );
            }

            queuedBikes.delete(key);

        } catch (error) {
            console.log('Image search error:', error.message);
            queuedBikes.delete(key);
        }
    }

    imageWorkerRunning = false;
}

function queueImageSearch(bike) {
    if (!bike || !bike.make || !bike.model) return;

    // Pixabay remains available while Unsplash is in its rate-limit cooldown.
    const key = getCacheKey(bike);

    if (getCachedImage(bike) || queuedBikes.has(key)) {
        return;
    }

    queuedBikes.add(key);

    imageQueue.push({
        bike
    });

    processImageQueue().catch(error => {
        console.log('Image queue error:', error.message);
        imageWorkerRunning = false;
    });
}

async function getMotorcycleImage(bike) {
    if (!bike || !bike.make || !bike.model) {
        return null;
    }

    const cached = getCachedImage(bike);

    if (cached) {
        return cached;
    }

    queueImageSearch(bike);

    return null;
}

async function addImages(motorcycles) {
    return motorcycles.map(bike => {
        const cached = getCachedImage(bike);

        if (!cached) {
            queueImageSearch(bike);
        }

        return {
            ...bike,
            image: cached?.image || null,
            photographer: cached?.photographer || null,
            photographerUrl: cached?.photographerUrl || null,
            photoUrl: cached?.photoUrl || null,
            downloadLocation: cached?.downloadLocation || null,
            unsplashPhotoId: cached?.provider === 'unsplash'
                ? cached?.id || null
                : null,
            imageProvider: cached?.provider || null
        };
    });
}

async function trackPhotoDownload(downloadLocation) {
    if (!downloadLocation) return false;

    if (!downloadLocation.startsWith('https://api.unsplash.com/')) {
        return false;
    }

    try {
        await axios.get(downloadLocation, {
            headers: getUnsplashHeaders(),
            timeout: 10000
        });

        return true;

    } catch (error) {
        console.log(
            'Unsplash download tracking error:',
            error.message
        );

        return false;
    }
}

function removeDuplicates(motorcycles) {
    const seen = new Set();

    return motorcycles.filter(bike => {
        const key = [
            cleanName(bike.make),
            cleanName(bike.model),
            bike.year || ''
        ].join('-');

        if (seen.has(key)) return false;

        seen.add(key);
        return true;
    });
}

function sortMotorcycles(motorcycles) {
    return motorcycles.sort((a, b) => {
        const nameA = `${a.make} ${a.model}`.toLowerCase();
        const nameB = `${b.make} ${b.model}`.toLowerCase();

        return nameA.localeCompare(nameB);
    });
}

async function getMotorcycles(make, model, year) {
    try {
        const params = {};

        if (make) params.make = make;
        if (model) params.model = model;
        if (year) params.year = year;

        const response = await axios.get(API_URL, {
            params,
            headers: {
                'X-Api-Key': process.env.API_NINJAS_KEY
            },
            timeout: 15000
        });

        return response.data || [];

    } catch (error) {
        console.log('Motorcycle API error:', error.message);
        return [];
    }
}

// Complete motorcycle catalogue - maximum 40 motorcycles.
async function getCatalogue() {
    try {
        let motorcycles = [];

        for (const make of manufacturers) {
            const results = await getMotorcycles(make);

            motorcycles = motorcycles.concat(
                results.slice(0, MOTORCYCLES_PER_MANUFACTURER)
            );
        }

        motorcycles = removeDuplicates(motorcycles);
        motorcycles = sortMotorcycles(motorcycles);

        return await addImages(motorcycles);

    } catch (error) {
        console.log('Catalogue error:', error.message);
        return [];
    }
}

// Featured motorcycles.
async function getFeaturedMotorcycles() {
    try {
        const featuredMakes = [
            'BMW',
            'Ducati',
            'Honda',
            'Kawasaki',
            'Yamaha'
        ];

        let motorcycles = [];

        for (const make of featuredMakes) {
            const results = await getMotorcycles(make);

            motorcycles = motorcycles.concat(results.slice(0, 2));
        }

        motorcycles = removeDuplicates(motorcycles);
        motorcycles = sortMotorcycles(motorcycles);

        return await addImages(motorcycles);

    } catch (error) {
        console.log('Featured motorcycles error:', error.message);
        return [];
    }
}

// Search motorcycles.
async function searchMotorcycles(make, model, year) {
    try {
        const results = await getMotorcycles(make, model, year);

        const motorcycles = sortMotorcycles(
            removeDuplicates(results)
        );

        return await addImages(motorcycles);

    } catch (error) {
        console.log('Motorcycle search error:', error.message);
        return [];
    }
}

// Individual motorcycle details.
async function getMotorcycleDetails(make, model, year) {
    try {
        const motorcycles = await getMotorcycles(make, model, year);

        if (!motorcycles.length) {
            return null;
        }

        const motorcycle = motorcycles[0];
        const cached = getCachedImage(motorcycle);

        motorcycle.image = cached?.image || null;
        motorcycle.photographer = cached?.photographer || null;
        motorcycle.photographerUrl = cached?.photographerUrl || null;
        motorcycle.photoUrl = cached?.photoUrl || null;
        motorcycle.downloadLocation = cached?.downloadLocation || null;
        motorcycle.unsplashPhotoId = cached?.provider === 'unsplash'
            ? cached?.id || null
            : null;
        motorcycle.imageProvider = cached?.provider || null;

        if (!cached) {
            queueImageSearch(motorcycle);
        }

        return motorcycle;

    } catch (error) {
        console.log('Motorcycle details error:', error.message);
        return null;
    }
}

module.exports = {
    getMotorcycles,
    getCatalogue,
    getFeaturedMotorcycles,
    searchMotorcycles,
    getMotorcycleDetails,
    getMotorcycleImage,
    trackPhotoDownload
};