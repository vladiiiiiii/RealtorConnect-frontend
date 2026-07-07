<p align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:0f172a,45:2563eb,100:14b8a6&height=180&section=header&text=RealtorConnect%20Frontend&fontColor=ffffff&fontSize=36&fontAlignY=38&desc=React%20client%20for%20a%20real%20estate%20platform&descAlignY=58&descSize=15&animation=fadeIn" alt="RealtorConnect Frontend banner" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-20232a?style=flat-square&logo=react&logoColor=61dafb" alt="React" />
  <img src="https://img.shields.io/badge/JavaScript-f7df1e?style=flat-square&logo=javascript&logoColor=111111" alt="JavaScript" />
  <img src="https://img.shields.io/badge/SignalR-512bd4?style=flat-square&logo=.net&logoColor=white" alt="SignalR" />
  <img src="https://img.shields.io/badge/Leaflet-199900?style=flat-square&logo=leaflet&logoColor=white" alt="Leaflet" />
  <img src="https://img.shields.io/badge/Axios-5a29e4?style=flat-square&logo=axios&logoColor=white" alt="Axios" />
  <img src="https://img.shields.io/badge/Bootstrap-7952b3?style=flat-square&logo=bootstrap&logoColor=white" alt="Bootstrap" />
  <img src="https://img.shields.io/badge/Framer%20Motion-0055ff?style=flat-square&logo=framer&logoColor=white" alt="Framer Motion" />
</p>

## About

React client for **RealtorConnect** — consumes the [backend API](https://github.com/vladiiiiiii/Realtor-connect-backend) to deliver the full realtor-client experience: browsing listings, real-time chat, maps, and ML-powered price estimates surfaced directly in the UI.

## Core Features

- **Listings Browser** — search, filter, and view property details.
- **Interactive Maps** — property locations rendered via Leaflet.
- **Real-Time Chat** — realtor-client messaging powered by SignalR.
- **Price Estimate UI** — displays the ML-driven price prediction returned by the backend, alongside comparable listings.
- **Favourites & Reviews** — save listings and leave realtor reviews.
- **Smooth UI/UX** — animated transitions via Framer Motion, responsive layout with Bootstrap.

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | React |
| HTTP Client | Axios |
| Real-time | SignalR client |
| Maps | Leaflet |
| Styling | Bootstrap |
| Animation | Framer Motion |

## Project Structure

```
RealtorConnect-frontend/
├── src/
│   ├── components/     # Reusable UI components
│   ├── pages/          # Route-level views
│   ├── services/       # API calls (Axios), SignalR client setup
│   ├── hooks/          # Custom React hooks
│   └── assets/         # Static assets
├── public/
└── package.json
```

## Getting Started

```bash
git clone https://github.com/vladiiiiiii/RealtorConnect-frontend.git
cd RealtorConnect-frontend
npm install
npm start
```

Make sure the [backend API](https://github.com/vladiiiiiii/Realtor-connect-backend) is running locally and the API base URL is configured in your environment file before starting the app.

## Related Repositories

- [RealtorConnect Backend](https://github.com/vladiiiiiii/Realtor-connect-backend) — ASP.NET Core API with ML price estimation

<p align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:14b8a6,55:2563eb,100:0f172a&height=100&section=footer" alt="Footer" />
</p>
