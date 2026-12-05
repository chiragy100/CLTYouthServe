import { opportunitiesData } from "./programs.js";

// ==========================================
// FIREBASE AUTHENTICATION & DATABASE SETUP
// ==========================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-auth.js";
import { getFirestore, doc, getDoc, updateDoc, arrayUnion, arrayRemove } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyCO-AmNN7QO_9wbqNq9nR1e_XYBdlRSLVg",
    authDomain: "clt-youthserve.firebaseapp.com",
    projectId: "clt-youthserve",
    storageBucket: "clt-youthserve.firebasestorage.app",
    messagingSenderId: "29022006642",
    appId: "1:29022006642:web:d783a76d7a0e2fd91b01eb",
    measurementId: "G-7LWN04E6QL"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Global state
let isLoggedIn = false;
let hasFullAccess = true; 
let currentUser = null;
let userStarredIds = []; 

// Listen for actual Firebase login state changes
onAuthStateChanged(auth, async (user) => {
    if (user) {
        isLoggedIn = true;
        currentUser = user;
        
        // Fetch the user's saved opportunities from Firestore
        const docRef = doc(db, "users", user.uid);
        try {
            const docSnap = await getDoc(docRef);
            if (docSnap.exists() && docSnap.data().starredOpportunities) {
                userStarredIds = docSnap.data().starredOpportunities;
            }
        } catch (error) {
            console.error("Error fetching saved opportunities:", error);
        }
    } else {
        isLoggedIn = false;
        currentUser = null;
        userStarredIds = [];
    }
    
    // Re-apply filters to re-render the UI based on auth & saved data
    applyFilters();
});

// ==========================================
// MAP INITIALIZATION
// ==========================================
const centerCoords = [35.12, -80.70]; 
const mapBounds = L.latLngBounds([34.72, -81.12], [35.58, -80.18]);
const map = L.map('interactive-map', {
    center: centerCoords,
    zoom: 10,
    minZoom: 9,
    maxZoom: 16,
    maxBounds: mapBounds,
    maxBoundsViscosity: 1,
    zoomSnap: 0.5,
    zoomDelta: 0.5,
    wheelPxPerZoomLevel: 120,
    zoomControl: true,
    worldCopyJump: false
});

L.tileLayer('https://api.maptiler.com/maps/streets-v4/{z}/{x}/{y}.png?key=algTQ7Nhcq5z8k3FE0BE', {
    attribution: '<a href="https://www.maptiler.com/copyright/" target="_blank">&copy; MapTiler</a> <a href="https://www.openstreetmap.org/copyright" target="_blank">&copy; OpenStreetMap contributors</a>'  
}).addTo(map);

const HomeControl = L.Control.extend({
    options: { position: "topleft" },
    onAdd() {
        const button = L.DomUtil.create("button", "map-home-control");
        button.type = "button";
        button.title = "Center map on my location";
        button.textContent = "My Location";
        L.DomEvent.disableClickPropagation(button);
        L.DomEvent.on(button, "click", () => {
            if (userLocation) map.setView([userLocation.lat, userLocation.lng], Math.max(map.getZoom(), 12));
            else if (navigator.geolocation) {
                navigator.geolocation.getCurrentPosition(
                    (position) => {
                        userLocation = { lat: position.coords.latitude, lng: position.coords.longitude };
                        map.setView([userLocation.lat, userLocation.lng], 12);
                    }
                );
            }
        });
        return button;
    }
});
map.addControl(new HomeControl());


// ==========================================
// STATE & DOM ELEMENTS
// ==========================================
const listingsGrid = document.getElementById("listings-grid");
const oppCountDisplay = document.getElementById("opp-count");
const searchInput = document.getElementById("search-input");
const categoryFilter = document.getElementById("category-filter");
const radiusFilter = document.getElementById("radius-filter");
const mapDistanceStatus = document.getElementById("map-distance-status");

let markerGroup = L.layerGroup().addTo(map);
let userLocation = null; 
let currentRadiusCircle = null; 

function formatDistance(coords) {
    if (!userLocation) return "Distance unavailable";
    const meters = map.distance(L.latLng(userLocation.lat, userLocation.lng), L.latLng(coords[0], coords[1]));
    const miles = meters / 1609.34;
    return `${miles < 1 ? miles.toFixed(2) : miles.toFixed(1)} miles away`;
}

// Helper function to show a modern toast message
function showToast(message, linkHTML = "") {
    let container = document.getElementById("toast-container");
    if (!container) {
        container = document.createElement("div");
        container.id = "toast-container";
        document.body.appendChild(container);
    }

    const toast = document.createElement("div");
    toast.className = "custom-toast";
    toast.innerHTML = `<span>${message}</span> ${linkHTML}`;
    
    container.appendChild(toast);

    setTimeout(() => toast.classList.add("show"), 10);

    setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// Modal generation function
function openModal(id) {
    const opp = opportunitiesData.find(o => o.id === id);
    if (!opp) return;

    const modal = document.getElementById('opp-modal');
    const modalBody = document.getElementById('modal-body');

    const verifiedBadgeHtml = opp.verified === true 
        ? `<span class="badge verified">🟢 Verified 501(c)(3)</span>` 
        : (opp.verified === "gov" ? `<span class="badge gov">🏛️ Government Organization</span>` : '');

    const statusBadgeText = opp.isOpen ? "Accepting Volunteers" : "Currently Full";
    const statusClass = opp.isOpen ? "status-open" : "status-closed";
    const applyDisabledClass = opp.isOpen ? "" : "disabled";
    const applyLabel = opp.isOpen ? "Apply via External Link" : "Applications Closed";
    const tasksListHtml = opp.responsibilities.map(t => `<li>${t}</li>`).join('');

    modalBody.innerHTML = `
        <div class="modal-header">
            <h2>${opp.name}</h2>
            <div class="modal-badges-container">
                ${verifiedBadgeHtml}
                <span class="badge status ${statusClass}">${statusBadgeText}</span>
            </div>
            <p><strong>Category:</strong> ${opp.category}</p>
            <p><strong>Website:</strong> <a href="https://${opp.website}" target="_blank">${opp.website}</a></p>
        </div>
        <div class="modal-section">
            <h3>About the Organization</h3>
            <p><em>"${opp.mission}"</em></p>
        </div>
        <div class="modal-section">
            <h3>Requirements</h3>
            <ul>
                <li><strong>Minimum Age:</strong> ${opp.age}</li>
                <li><strong>Background Check:</strong> ${opp.bgCheck}</li>
                <li><strong>Training Required:</strong> ${opp.training}</li>
            </ul>
        </div>
        <div class="modal-section">
            <h3>Time Commitment & Schedule</h3>
            <ul>
                <li><strong>Type:</strong> ${opp.commitment}</li>
                <li><strong>Shift Length (Hours Earned):</strong> ${opp.hours}</li>
                <li><strong>Schedule:</strong> ${opp.schedule}</li>
            </ul>
        </div>
        <div class="modal-section">
            <h3>What You'll Do</h3>
            <ul>${tasksListHtml}</ul>
        </div>
        <div class="modal-section modal-section-no-border">
            <h3>Contact & Location</h3>
            <p>📍 ${opp.address}</p>
            <p>✉️ Send Email/Phone: <a href="mailto:${opp.contactInfo}"> ${opp.contactInfo}</a></p>
        </div>
        <div class="modal-footer">
            <a href="${opp.isOpen ? opp.link : '#'}" target="_blank" rel="noopener" class="modal-apply-btn ${applyDisabledClass}">
                ${applyLabel}
            </a>
            <p class="modal-timestamp">Last Updated: December 2026</p>
        </div>
    `;
    modal.classList.add('active');
}

// Global Event Delegation for buttons (Learn More & Star Button)
// Global Event Delegation for buttons (Learn More & Star Button)
document.addEventListener('click', async function(e) {
    // 1. Check if they clicked "Learn More"
    const modalBtn = e.target.closest('.open-modal-btn');
    if (modalBtn) {
        const id = parseInt(modalBtn.getAttribute('data-opp-id'), 10);
        openModal(id);
        return;
    }

    // 2. Check if they clicked the Star/Save button
    const starBtn = e.target.closest('.star-btn');
    if (starBtn) {
        if (!isLoggedIn || !currentUser) {
            showToast("Please sign in to save opportunities!", `<a href="login.html">Sign In</a>`);
            return;
        }

        const id = parseInt(starBtn.getAttribute('data-opp-id'), 10);
        const isCurrentlyStarred = userStarredIds.includes(id);
        const userRef = doc(db, "users", currentUser.uid);

        try {
            if (isCurrentlyStarred) {
                userStarredIds = userStarredIds.filter(savedId => savedId !== id);
                starBtn.textContent = '☆';
                starBtn.setAttribute("aria-label", "Save opportunity");
                starBtn.title = "Save opportunity";
                await updateDoc(userRef, { starredOpportunities: arrayRemove(id) });
                showToast("Removed from your saved opportunities.");
            } else {
                userStarredIds.push(id);
                starBtn.textContent = '⭐';
                starBtn.setAttribute("aria-label", "Remove from saved opportunities");
                starBtn.title = "Remove saved opportunity";
                await updateDoc(userRef, { starredOpportunities: arrayUnion(id) });
                showToast("Saved to your opportunities! ⭐");
            }
        } catch (error) {
            console.error("Error updating saved opportunities:", error);
            showToast("Something went wrong. Please try again.");
        }
        
        return; // Prevent the card click logic from triggering when starring
    }

    // 3. Check if they clicked the Card itself (MOVED OUTSIDE THE STAR BLOCK)
    const card = e.target.closest('.opp-card');
    if (card) {
        const id = parseInt(card.getAttribute('data-opp-id'), 10);
        
        // Reset the old active marker back to blue
        if (activeMarkerId !== null && mapMarkers[activeMarkerId]) {
            mapMarkers[activeMarkerId].setIcon(defaultIcon);
        }

        // Set the new active marker to red
        activeMarkerId = id;
        const targetMarker = mapMarkers[id];

        if (targetMarker) {
            targetMarker.setIcon(redIcon);
            
            // Pan the map to the marker and open its popup
            map.setView(targetMarker.getLatLng(), 14); // 14 is the zoom level, adjust as needed

            setTimeout(() => {
                targetMarker.openPopup();
            }, 300);

            targetMarker.openPopup();
            


            // Optional: Scroll to top of map if on mobile
            if (window.innerWidth < 768) {
                document.getElementById('interactive-map').scrollIntoView({ behavior: 'smooth' });
            }
        }
    }
});
// ==========================================
// MAP MARKER ICONS & TRACKING
// ==========================================
const defaultIcon = new L.Icon({
    iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
    iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

const redIcon = new L.Icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

// We will use these to keep track of which marker goes with which card
let mapMarkers = {}; 
let activeMarkerId = null;


// ==========================================
// RENDERING & FILTERING LOGIC
// ==========================================
function renderOpportunities(dataToRender) {
    if (oppCountDisplay) oppCountDisplay.textContent = dataToRender.length;
    if (listingsGrid) listingsGrid.innerHTML = '';
    markerGroup.clearLayers();

    mapMarkers = {};

    dataToRender.forEach(opp => {
        // Render Map Marker for Opportunity
        const marker = L.marker(opp.coords, { icon: defaultIcon });

        const popupContent = `
          <div class="map-popup-card">
            <h3 class="popup-title">${opp.name}</h3>
            <span class="popup-category-tag">${opp.category}</span>
            <p class="popup-text"><strong>Status:</strong> ${opp.isOpen ? 'Accepting Volunteers' : 'Currently Full'}</p>
            <p class="popup-text distance-label">📍 ${formatDistance(opp.coords)}</p>
            <p class="popup-text">📍 ${opp.address}</p>
            <hr class="popup-divider">
            <button class="btn-card full-width open-modal-btn" data-opp-id="${opp.id}">Learn More</button>
          </div>
        `;
        marker.bindPopup(popupContent);
        if (userLocation) {
            marker.bindTooltip(formatDistance(opp.coords), {
                permanent: true,
                direction: "top",
                offset: [0, -12],
                className: "distance-tooltip"
            });
        }
        markerGroup.addLayer(marker);
        
        mapMarkers[opp.id] = marker;

        // Render Left-Side Card
        if (listingsGrid) {
            const statusBadgeClass = opp.isOpen ? "status-open" : "status-closed";
            const statusBadgeText = opp.isOpen ? "Open" : "Closed";
            
            const verifiedBadge = opp.verified === true 
                ? `<span class="verified-badge">🟢 Verified Nonprofit</span>` 
                : (opp.verified === "gov" ? `<span class="gov-badge">🏛️ Gov Org</span>` : '');

            const tasksPreviewHTML = opp.responsibilities.slice(0,3).map(task => `<li>${task}</li>`).join('');
            const dynamicBgStyle = opp.imageSrc ? `background-image: url('${opp.imageSrc}');` : '';
            
            const starIcon = userStarredIds.includes(opp.id) ? '⭐' : '☆';

            const cardHTML = `
              <div class="opp-card" data-opp-id="${opp.id}" style="cursor: pointer;">
                <div class="opp-img ${opp.imgClass || ''}" style="${dynamicBgStyle}">
                  <span class="category-tag ${statusBadgeClass}">${statusBadgeText}</span>
                </div>

                <div class="opp-content" style="position: relative;">
                    <button class="star-btn" data-opp-id="${opp.id}" aria-label="${userStarredIds.includes(opp.id) ? "Remove from saved opportunities" : "Save opportunity"}" title="${userStarredIds.includes(opp.id) ? "Remove saved opportunity" : "Save opportunity"}" style="position: absolute; top: 10px; right: 10px; background: rgba(255,255,255,0.9); border: 1px solid #ddd; border-radius: 50%; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; cursor: pointer; font-size: 1.2rem; box-shadow: 0 2px 4px rgba(0,0,0,0.1); z-index: 2; transition: transform 0.1s;">
                        ${starIcon}
                    </button>
                  <h3>${opp.name}</h3>
                  
                  <p class="org-name">${opp.category} &nbsp; ${verifiedBadge}</p>
                  
                  <p class="opp-description">${opp.description}</p>

                  <div class="opp-details">
                    <span>📍 ${opp.city}</span>
                    <span class="distance-label">${formatDistance(opp.coords)}</span>
                    <span>⏱️ ${opp.hours}</span>
                    <span>📅 ${opp.commitment}</span>
                  </div>

                  <div class="role-brief">
                    <strong>What You'll Do:</strong>
                    <ul>${tasksPreviewHTML}</ul>
                  </div>

                  <button class="btn-card align-bottom open-modal-btn" data-opp-id="${opp.id}">Learn More</button>
                </div>
              </div>
            `;
            listingsGrid.insertAdjacentHTML("beforeend", cardHTML);
        }
    });
}

function applyFilters() {
    const searchTerm = searchInput.value.toLowerCase().trim();
    const selectedCategory = categoryFilter.value;
    const selectedRadius = radiusFilter.value ? parseInt(radiusFilter.value, 10) : null;

    const filteredData = opportunitiesData.filter(opp => {
        const matchesSearch = opp.name.toLowerCase().includes(searchTerm) || opp.description.toLowerCase().includes(searchTerm) || opp.category.toLowerCase().includes(searchTerm);
        const matchesCategory = selectedCategory === "" || opp.category === selectedCategory;
        
        let matchesRadius = true;
        if (selectedRadius && userLocation) {
            const oppLatLng = L.latLng(opp.coords[0], opp.coords[1]);
            const userLatLng = L.latLng(userLocation.lat, userLocation.lng);
            const distanceInMiles = map.distance(userLatLng, oppLatLng) / 1609.34;
            matchesRadius = distanceInMiles <= selectedRadius;
        }

        return matchesSearch && matchesCategory && matchesRadius;
    });

    if (currentRadiusCircle) {
        map.removeLayer(currentRadiusCircle);
        currentRadiusCircle = null;
    }

    if (selectedRadius && userLocation) {
        const radiusInMeters = selectedRadius * 1609.34;
        currentRadiusCircle = L.circle([userLocation.lat, userLocation.lng], {
            radius: radiusInMeters,
            color: '#1b4332',      
            fillColor: '#1b4332',
            fillOpacity: 0.1,      
            weight: 2
        }).addTo(map);
        map.fitBounds(currentRadiusCircle.getBounds(), { padding: [20, 20], maxZoom: 13 });
    }

    if (mapDistanceStatus) {
        if (!userLocation) {
            mapDistanceStatus.textContent = "Allow location access to see exact distances.";
        } else if (selectedRadius) {
            mapDistanceStatus.textContent = `Showing opportunities within ${selectedRadius} miles.`;
        } else {
            mapDistanceStatus.textContent = "Distances shown from your current location. Click a marker for details.";
        }
    }

    renderOpportunities(filteredData);
}

// Attach Event Listeners
searchInput.addEventListener('input', applyFilters);
categoryFilter.addEventListener('change', applyFilters);
radiusFilter.addEventListener('change', () => {
    if (!userLocation && radiusFilter.value !== "") {
        alert("We need your location to calculate distance. Please allow location access in your browser.");
        radiusFilter.value = ""; 
        return;
    }
    applyFilters();
});

// Initial Render
renderOpportunities(opportunitiesData);
setTimeout(() => { map.invalidateSize(); }, 200);

// Modal Close Logic
const modalOverlay = document.getElementById('opp-modal');
if (modalOverlay) {
    modalOverlay.querySelector('.close-modal').addEventListener('click', () => modalOverlay.classList.remove('active'));
    modalOverlay.addEventListener('click', (e) => { if (e.target === modalOverlay) modalOverlay.classList.remove('active'); });
}

// User Location Logic
if ("geolocation" in navigator) {
    navigator.geolocation.getCurrentPosition(
        (position) => {
            userLocation = { lat: position.coords.latitude, lng: position.coords.longitude };
            const userMarker = L.circleMarker([userLocation.lat, userLocation.lng], {
                radius: 8, fillColor: "#007bff", color: "#fff", weight: 2, opacity: 1, fillOpacity: 0.8
            }).addTo(map);
            userMarker.bindPopup("<strong>You are here</strong>").openPopup();
            map.setView([userLocation.lat, userLocation.lng], Math.min(Math.max(map.getZoom(), 11), 13));
            applyFilters();
        },
        (error) => { 
            console.log("Location access denied/unavailable."); 
            radiusFilter.disabled = true;
            radiusFilter.options[0].text = "Location Disabled";
        }
    );
}