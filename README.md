# ColdChain Monitor

A small cold-chain dashboard demo for tracking refrigerated shipments, reading temperature history, and following up on temperature excursions. The demo uses sample readings and browser `localStorage`; it does not connect to real sensors.

## Run it

Open `index.html` in a modern browser. For a local server, run `python3 -m http.server 8000` from this folder and visit `http://localhost:8000`.

Bootstrap 5 and the Manrope / DM Sans fonts load from CDNs. The app itself is plain HTML, CSS, and JavaScript.

## Use the demo

- Select a shipment to see its route, configured temperature range, readings, and related alerts.
- Use the Shipments view to search by shipment, cargo, or route and filter by current temperature status.
- In Alert Center, acknowledge an alert or mark it resolved. Acknowledged alerts remain open until resolved.
- Select **Simulate reading** to add a sample sensor reading. An out-of-range reading creates one alert, linked to that reading.
- Reloading the page keeps shipment data and alert status in this browser. Use the browser console to clear `coldchain-monitor-v1` from `localStorage` if you want to restore the original sample data.

## Temperature rules

Each shipment has its own inclusive minimum and maximum. A reading within that range is Normal. A reading outside the range by less than 2°C is Warning; a reading at least 2°C outside is Critical. This demo threshold makes the two alert levels visible; adjust `CRITICAL_MARGIN` in `app.js` if your project mentor gives you a different rule.

## Project files

- `index.html` — page structure and navigation
- `styles.css` — responsive layout, visual states, and reduced-motion support
- `app.js` — sample data, temperature evaluation, localStorage, rendering, and interactions
