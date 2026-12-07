
const express = require('express');
const path = require('path');
require('dotenv').config();

const indexRoutes = require('./routes/index');

const app = express();
const PORT = process.env.PORT || 3000;

// Set up EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Set up form data and JSON
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Load CSS, JavaScript and images
app.use(express.static(path.join(__dirname, 'public')));

// Load website routes
app.use('/', indexRoutes);

// Start the website
app.listen(PORT, () => {
    console.log(`MotoHub is running on port ${PORT}`);
});
