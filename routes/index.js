
const express = require('express');
const router = express.Router();

const motorcycleService = require('../services/motorcycleService');

// Homepage
router.get('/', async (req, res) => {
    try {
        const motorcycles =
            await motorcycleService.getFeaturedMotorcycles();

        res.render('index', {
            title: 'MotoHub',
            motorcycles: motorcycles
        });

    } catch (error) {
        console.log(error);
        res.render('index', {
            title: 'MotoHub',
            motorcycles: []
        });
    }
});

// Full motorcycle catalogue
router.get('/motorcycles', async (req, res) => {
    try {
        const motorcycles =
            await motorcycleService.getCatalogue();

        res.render('motorcycles', {
            title: 'Motorcycle Catalogue',
            motorcycles: motorcycles
        });

    } catch (error) {
        console.log(error);
        res.status(500).send('Unable to load the motorcycle catalogue.');
    }
});

// Search motorcycles
router.get('/search', async (req, res) => {
    try {
        const make = req.query.make || '';
        const model = req.query.model || '';
        const year = req.query.year || '';

        const motorcycles =
            await motorcycleService.searchMotorcycles(make, model, year);

        res.render('motorcycles', {
            title: 'Search Results',
            motorcycles: motorcycles
        });

    } catch (error) {
        console.log(error);
        res.status(500).send('Unable to search motorcycles.');
    }
});

// Individual motorcycle specifications
router.get('/motorcycle-details/:key', async (req, res) => {
    try {
        const details = req.params.key.split('|');

        if (details.length !== 3) {
            return res.status(400).send('Invalid motorcycle details.');
        }

        const make = details[0];
        const model = details[1];
        const year = details[2];

        const motorcycle =
            await motorcycleService.getMotorcycleDetails(make, model, year);

        if (!motorcycle) {
            return res.status(404).send('Motorcycle not found.');
        }

        res.render('details', {
            title: motorcycle.make + ' ' + motorcycle.model,
            motorcycle: motorcycle
        });

    } catch (error) {
        console.log(error);
        res.status(500).send('Unable to load motorcycle specifications.');
    }
});

module.exports = router;
