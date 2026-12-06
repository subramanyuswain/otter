# Nearby Goods

A mobile web app for finding shops likely to carry an everyday product within 5 km of your current position. Rust runs on the phone through WebAssembly to match product words to store categories and calculate straight-line distance. OpenStreetMap's public Overpass service supplies shop locations. Inventory, prices, and opening hours are unverified.

## Run locally

The web folder includes the compiled app. From the project root, run:

    python3 -m http.server 3000 --directory web

Visit http://localhost:3000 and allow location when searching. On a phone, serve the web folder from an HTTPS static host and open that address in your browser. Add the page to your home screen for quick access. A plain HTTP LAN address generally cannot request phone location.

## Rebuild

    rustup target add wasm32-unknown-unknown
    cargo test
    cargo build --release --target wasm32-unknown-unknown
    cp target/wasm32-unknown-unknown/release/nearby_goods.wasm web/

Edit the vocabulary in src/lib.rs to add products. Searches transmit coordinates and matching shop categories directly to Overpass. Results depend on local map coverage. Directions open Google Maps when selected.
