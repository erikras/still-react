# Starter dashboard

This repository keeps one teaching dashboard under docs/starter-dashboard/.
It is documentation, not a product app.

Copy these files into your own project when you want a first screen.
The view takes placeholder props. Nothing here fetches or reads secrets.

## What it shows

- A greeting
- A weather-shaped panel with temperature, condition, high, and low
- Two fake lists: agenda and notes

Sample data lives in data.ts. Replace that object at the application boundary and keep the React tree a pure view.

Host imports come from @still-react/react only: Screen, Box, Row, Column, Text, and Divider.

## Preview

From the repository root, run the demo script.
It opens a live browser preview that updates when you save any file here.
The toolbar switches between Dashboard.tsx and its mashup siblings:
half-horizontal, half-vertical, and quadrant.
The preview:html script writes the raw markup to out/starter-dashboard.html.
