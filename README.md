# MotoHub – Motorcycle Discovery Website

## Project Overview

MotoHub is a dynamic motorcycle discovery website developed using Node.js, Express and EJS. The website allows users to browse motorcycles from different manufacturers, search for specific models and view individual motorcycle details.

The project uses external APIs to retrieve motorcycle information and motorcycle images, providing users with a more interactive browsing experience.

## Features

- **Homepage:** Introduction to MotoHub and motorcycle discovery.
- **Motorcycle Catalogue:** Browse motorcycles from multiple manufacturers.
- **Search Functionality:** Search for motorcycles by make and model.
- **Motorcycle Details:** View individual motorcycle information.
- **Dynamic Content:** Motorcycle information is rendered using EJS templates.
- **Image Integration:** Motorcycle images are retrieved using Unsplash and Pixabay.
- **Image Caching:** Retrieved images are cached to reduce repeated API requests.
- **Responsive Design:** Bootstrap styling provides a responsive interface.

## Technologies Used

| Technology | Purpose |
|---|---|
| HTML5 | Website structure |
| CSS3 | Custom styling |
| JavaScript | Client-side functionality |
| Bootstrap 5 | Responsive design |
| Node.js | Server-side JavaScript |
| Express.js | Server and routing |
| EJS | Dynamic page templating |
| Axios | HTTP requests to external APIs |
| API Ninjas | Motorcycle information |
| Unsplash API | Motorcycle images |
| Pixabay API | Alternative motorcycle images |

## Project Structure

```text
MotoHub/
│
├── app.js
├── package.json
├── package-lock.json
├── .gitignore
│
├── public/
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   └── main.js
│   └── images/
│       └── motorcycle-placeholder.jpg
│
├── routes/
│   └── index.js
│
├── services/
│   ├── motorcycleService.js
│   └── motorcycle-image-cache.json
│
└── views/
    ├── index.ejs
    ├── motorcycles.ejs
    └── details.ejs
```

## Installation and Setup

### Requirements

- Node.js
- npm
- A web browser
- API keys for the external services used by the application

### 1. Install Dependencies

Open a terminal in the project directory and run:

```bash
npm install
```

### 2. Configure Environment Variables

Create a `.env` file in the project root directory.

Add your API keys using the following variable names:

```env
API_NINJAS_KEY=fkECPUsLPp49y7yzL2IDuEqa9VWQwwAwlvdB1rcS
UNSPLASH_ACCESS_KEY=-12Jw3JiGxQRhY2NgBIp6CObO14yNOS2eAwYiRPejK4
PIXABAY_API_KEY=59037758-c73a184c07a9966278bd82235
```

Add any additional API variables required by the image service configuration in the source code.

**Important:** API keys must remain private and should never be committed to GitHub.

### 3. Start the Application

Run:

```bash
npm start
```

The application runs on port 3000 by default.

### 4. Open the Website

In Codio, use the Preview option to open the application running on port 3000.

## Main Routes

| Route | Description |
|---|---|
| `/` | Displays the homepage |
| `/motorcycles` | Displays the motorcycle catalogue |
| `/search` | Handles motorcycle searches |
| `/motorcycle-details/:bike` | Displays individual motorcycle details |

## External API Integrations

MotoHub uses external APIs to provide dynamic information and images.

- **API Ninjas:** Provides motorcycle data.
- **Unsplash:** Supplies motorcycle images.
- **Pixabay:** Provides alternative images when suitable Unsplash images are unavailable

The application uses Axios to make HTTP requests to external services. Retrieved information and images are processed and displayed through the website.

## Running in Codio

1. Open the MotoHub project workspace.
2. Open the terminal.
3. Install dependencies using `npm install` if required.
4. Ensure the `.env` file contains the required API keys.
5. Run `npm start`.
6. Open the application using Codio Preview on port 3000.

## Author

**Kris Dzingus**

**Project:** MotoHub  
**Module:** CE2000 – Dynamic Web Technologies# motohub


## AI Acknowledgement

This README was AI-generated with assistance from ChatGPT for summarisation and documentation purposes. It provides an overview of the MotoHub project, its technologies, features and setup instructions.

The README is intended as supporting project documentation and does not replace the original source code or implementation.

