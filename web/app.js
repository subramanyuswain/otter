const form = document.querySelector('form');
const query = document.querySelector('#query');
const status = document.querySelector('#status');
const results = document.querySelector('#results');
const search = document.querySelector('#search');
let core;
try {
  const response = await fetch('nearby_goods.wasm');
  core = (await WebAssembly.instantiate(await response.arrayBuffer())).instance.exports;
} catch {
  status.textContent = 'The search engine could not load. Refresh to try again.';
  search.disabled = true;
}

document.querySelectorAll('.ideas button').forEach(button => {
  button.onclick = () => { query.value = button.textContent; query.focus(); };
});

form.onsubmit = async event => {
  event.preventDefault();
  if (!core || search.disabled) return;
  results.replaceChildren();
  const bytes = new TextEncoder().encode(query.value.trim());
  const ptr = core.query_buffer();
  new Uint8Array(core.memory.buffer, ptr, bytes.length).set(bytes);
  const length = core.match_query(bytes.length);
  const tags = new TextDecoder().decode(new Uint8Array(core.memory.buffer, ptr, length));
  if (!tags) {
    status.textContent = 'No matching product category yet. Try milk, bread, medicine, electronics, hardware, books, shoes or flowers.';
    return;
  }
  search.disabled = true;
  query.readOnly = true;
  document.querySelectorAll('.ideas button').forEach(button => button.disabled = true);
  try {
    status.textContent = 'Finding your location…';
    if (!navigator.geolocation) throw Error('Location needs a supported browser and HTTPS or localhost.');
    const {coords} = await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve,
      () => reject(Error('Location unavailable. Allow location access and try again.')), {timeout:15000, maximumAge:60000}));
    const {latitude, longitude} = coords;
    status.textContent = 'Searching nearby shops…';
    const data = '[out:json][timeout:25];nwr(around:5000,' + latitude + ',' + longitude + ')["shop"~"^(' + tags + ')$"];out center;';
    const response = await fetch('https://overpass-api.de/api/interpreter', {
      method:'POST', body:new URLSearchParams({data}), signal:AbortSignal.timeout(35000)
    });
    if (!response.ok) throw Error('The shop directory is unavailable. Please try again shortly.');
    const payload = await response.json();
    if (payload.remark || !Array.isArray(payload.elements)) throw Error('The directory could not finish this search. Try again.');
    const shops = [];
    for (const item of payload.elements) {
      const {lat, lon} = item.center || item;
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      const distance = core.distance_km(latitude, longitude, lat, lon);
      if (distance <= 5) shops.push({item, lat, lon, distance});
    }
    shops.sort((a,b) => a.distance - b.distance);
    status.textContent = shops.length ? shops.length + ' possible ' + (shops.length === 1 ? 'shop' : 'shops') + ' within 5 km · Stock unverified' : 'No matching shops mapped within 5 km.';
    for (const {item, lat, lon, distance} of shops) {
      const card = document.createElement('article');
      const title = document.createElement('h2');
      title.textContent = item.tags.name || 'Unnamed shop';
      const details = document.createElement('p');
      details.textContent = item.tags.shop.replaceAll('_',' ') + ' · ' + distance.toFixed(2) + ' km away';
      const link = document.createElement('a');
      link.href = 'https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=' + lat + ',' + lon;
      link.textContent = 'Walking directions ↗';
      card.append(title, details, link); results.append(card);
    }
  } catch (error) {
    status.textContent = error instanceof TypeError || error.name === 'TimeoutError' ? 'Could not reach the shop directory. Try again shortly.' : error.message;
  } finally {
    search.disabled = false;
    query.readOnly = false;
    document.querySelectorAll('.ideas button').forEach(button => button.disabled = false);
  }
};
