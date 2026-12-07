
// Search through the motorcycle catalogue
const searchInput = document.getElementById('bikeSearch');

if (searchInput) {
    searchInput.addEventListener('input', function() {
        const searchText = this.value.toLowerCase();
        const bikes = document.querySelectorAll('.bike-item');

        bikes.forEach(function(bike) {
            const bikeName = bike.textContent.toLowerCase();

            if (bikeName.includes(searchText)) {
                bike.style.display = '';
            } else {
                bike.style.display = 'none';
            }
        });
    });
}
