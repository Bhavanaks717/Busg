const API = "/api/v1/bus-bookings";

let allBookingsCache = [];
let editingBookingId = null;
let currentSearch = "";

let activeFilters = {
    busType: "",
    travelDate: "",
    source: "",
    destination: ""
};

let selectedSeat = null;
let bookedSeats = [];
let seatLoading = false;

const TOTAL_SEATS = 40;

// ==========================================
// HELPERS
// ==========================================

function formatBusType(type) {
    if (type === "SLEEPER") return "Sleeper";
    if (type === "NON_SLEEPER") return "Non-Sleeper";
    return type || "-";
}

function formatCurrency(amount) {
    return "₹" + Number(amount || 0).toLocaleString("en-IN");
}

function escapeHTML(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function getBookingId(booking) {
    return booking.bookingId ?? booking.id;
}

function showMessage(message, type = "success") {
    const messageBox = document.getElementById("messageBox");

    if (!messageBox) return;

    messageBox.textContent = message;
    messageBox.className = `alert alert-${type}`;
    messageBox.style.display = "block";

    clearTimeout(showMessage.timer);

    showMessage.timer = setTimeout(() => {
        messageBox.style.display = "none";
    }, 7000);
}

function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = value ?? "";
    }
}

async function fetchBookings() {
    const response = await fetch(API);

    if (!response.ok) {
        throw new Error("Failed to fetch bookings.");
    }

    return await response.json();
}

// ==========================================
// DASHBOARD
// ==========================================

async function loadDashboard() {
    try {
        const response = await fetch(`${API}/stats`);

        if (!response.ok) {
            throw new Error("Unable to load dashboard statistics.");
        }

        const stats = await response.json();

        setText("totalBookings", stats.totalBookings ?? 0);
        setText("todayBookings", stats.todaysBookings ?? 0);
        setText("totalFare", formatCurrency(stats.totalFare ?? 0));

        const bookings = await fetchBookings();

        const today = new Date().toISOString().split("T")[0];

        const upcoming = bookings.filter(booking => {
            return booking.travelDate >= today;
        });

        setText("upcomingJourneys", upcoming.length);

        displayRecentBookings(bookings);

    } catch (error) {
        console.error("Dashboard error:", error);
        showMessage("Unable to load dashboard.", "danger");
    }
}

function displayRecentBookings(bookings) {
    const table = document.getElementById("recentBookingsTable");

    if (!table) return;

    const recent = [...bookings]
        .sort((a, b) => Number(getBookingId(b)) - Number(getBookingId(a)))
        .slice(0, 5);

    if (recent.length === 0) {
        table.innerHTML = `
            <tr>
                <td colspan="8" class="text-center text-muted">
                    No bookings available.
                </td>
            </tr>
        `;
        return;
    }

    table.innerHTML = recent.map(booking => `
        <tr>
            <td>${escapeHTML(getBookingId(booking))}</td>
            <td>${escapeHTML(booking.passengerName)}</td>
            <td>${escapeHTML(booking.busNumber)}</td>
            <td>${escapeHTML(formatBusType(booking.busType))}</td>
            <td>
                ${escapeHTML(booking.source)}
                →
                ${escapeHTML(booking.destination)}
            </td>
            <td>${escapeHTML(booking.travelDate)}</td>
            <td>${formatCurrency(booking.ticketFare)}</td>
            <td>
                <button class="btn btn-sm btn-info"
                    onclick="viewTicket(${getBookingId(booking)})">
                    Ticket
                </button>

                <button class="btn btn-sm btn-warning"
                    onclick="editBooking(${getBookingId(booking)})">
                    Edit
                </button>
            </td>
        </tr>
    `).join("");
}

// ==========================================
// BOOKING FORM
// ==========================================

function showBookingForm() {
    resetBookingForm();

    const formSection = document.getElementById("bookingFormSection");

    if (formSection) {
        formSection.style.display = "block";
    }

    setText("bookingFormTitle", "New Bus Booking");
    setText("saveBookingBtn", "Save Booking");

    editingBookingId = null;
}

function hideBookingForm() {
    const formSection = document.getElementById("bookingFormSection");

    if (formSection) {
        formSection.style.display = "none";
    }
}

function resetBookingForm() {
    const form = document.getElementById("busBookingForm");

    if (form) {
        form.reset();
    }

    editingBookingId = null;
    selectedSeat = null;
    bookedSeats = [];

    const seatInput = document.getElementById("seatNumber");
    const seatDisplay = document.getElementById("selectedSeatDisplay");
    const seatLayout = document.getElementById("seatLayout");
    const fareInput = document.getElementById("ticketFare");

    if (seatInput) seatInput.value = "";
    if (seatDisplay) seatDisplay.textContent = "None";
    if (fareInput) fareInput.value = "";

    if (seatLayout) {
        seatLayout.innerHTML = `
            <p class="text-muted">
                Enter bus number and travel date to load seats.
            </p>
        `;
    }
}

// ==========================================
// AUTOMATIC FARE
// ==========================================

function updateFare() {
    const busType = document.getElementById("busType")?.value;
    const fareInput = document.getElementById("ticketFare");

    if (!fareInput) return;

    if (busType === "NON_SLEEPER") {
        fareInput.value = 750;
    } else if (busType === "SLEEPER") {
        fareInput.value = 1250;
    } else {
        fareInput.value = "";
    }
}

// ==========================================
// SEAT LAYOUT
// ==========================================

function createSeatLayout() {
    const seatLayout = document.getElementById("seatLayout");

    if (!seatLayout) return;

    seatLayout.innerHTML = "";

    // 40 seats, arranged as 2 + aisle + 2
    for (let row = 0; row < 10; row++) {

        for (let position = 0; position < 4; position++) {

            const seatNumber = row * 4 + position + 1;

            const seat = document.createElement("button");

            seat.type = "button";
            seat.className = "seat available";
            seat.textContent = seatNumber;
            seat.dataset.seat = seatNumber;
            seat.title = `Seat ${seatNumber}`;

            seatLayout.appendChild(seat);

            // Add aisle between left and right seats
            if (position === 1) {
                const aisle = document.createElement("div");
                aisle.className = "seat-gap";
                seatLayout.appendChild(aisle);
            }
        }
    }
}

// ==========================================
// LOAD BOOKED SEATS
// ==========================================

async function loadAvailableSeats() {
    const busNumber = document.getElementById("busNumber")?.value.trim();
    const travelDate = document.getElementById("travelDate")?.value;

    const seatLayout = document.getElementById("seatLayout");
    const seatInput = document.getElementById("seatNumber");
    const seatDisplay = document.getElementById("selectedSeatDisplay");

    if (!seatLayout) return;

    selectedSeat = null;

    if (seatInput) seatInput.value = "";
    if (seatDisplay) seatDisplay.textContent = "None";

    if (!busNumber || !travelDate) {
        seatLayout.innerHTML = `
            <p class="text-muted">
                Enter bus number and travel date to load seats.
            </p>
        `;
        return;
    }

    seatLoading = true;

    seatLayout.innerHTML = `
        <p class="text-primary">Loading seats...</p>
    `;

    try {
        const bookings = await fetchBookings();

        bookedSeats = bookings
            .filter(booking =>
                String(booking.busNumber || "").trim().toLowerCase() ===
                    busNumber.toLowerCase() &&
                String(booking.travelDate || "").substring(0, 10) === travelDate &&
                String(getBookingId(booking)) !== String(editingBookingId)
            )
            .map(booking => Number(booking.seatNumber));

        createSeatLayout();
        updateSeatStatus();

    } catch (error) {
        console.error("Seat loading error:", error);

        seatLayout.innerHTML = `
            <p class="text-danger">
                Unable to load seats. Please try again.
            </p>
        `;

    } finally {
        seatLoading = false;
    }
}

// ==========================================
// SEAT STATUS
// ==========================================

function updateSeatStatus() {
    const seats = document.querySelectorAll("#seatLayout .seat");

    seats.forEach(seat => {
        const seatNumber = Number(seat.dataset.seat);

        seat.className = "seat";

        if (bookedSeats.includes(seatNumber)) {
            seat.classList.add("booked");
            seat.disabled = true;
            seat.title = "Already booked";
            return;
        }

        seat.disabled = false;
        seat.classList.add("available");
        seat.title = `Seat ${seatNumber} - Available`;

        if (selectedSeat === seatNumber) {
            seat.className = "seat selected";
            seat.title = `Seat ${seatNumber} - Selected`;
        }
    });
}

function selectSeat(seatNumber) {
    if (bookedSeats.includes(seatNumber)) {
        showMessage("This seat is already booked.", "warning");
        return;
    }

    selectedSeat = seatNumber;

    const seatInput = document.getElementById("seatNumber");
    const seatDisplay = document.getElementById("selectedSeatDisplay");

    if (seatInput) {
        seatInput.value = seatNumber;
    }

    if (seatDisplay) {
        seatDisplay.textContent = seatNumber;
    }

    updateSeatStatus();
}

// ==========================================
// SEAT CLICK
// ==========================================

document.addEventListener("click", function(event) {
    const seat = event.target.closest("#seatLayout .seat");

    if (!seat || seat.disabled || seat.classList.contains("booked")) {
        return;
    }

    selectSeat(Number(seat.dataset.seat));
});

// ==========================================
// EDIT BOOKING
// ==========================================

async function editBooking(id) {
    try {
        const response = await fetch(`${API}/${id}`);

        if (!response.ok) {
            throw new Error("Booking not found.");
        }

        const booking = await response.json();

        editingBookingId = id;

        showSection("bookingFormSection");

        document.getElementById("bookingFormTitle").textContent =
            `Edit Booking #${id}`;

        document.getElementById("saveBookingBtn").textContent =
            "Update Booking";

        document.getElementById("passengerName").value =
            booking.passengerName ?? "";

        document.getElementById("busNumber").value =
            booking.busNumber ?? "";

        document.getElementById("busType").value =
            booking.busType ?? "";

        document.getElementById("source").value =
            booking.source ?? "";

        document.getElementById("destination").value =
            booking.destination ?? "";

        document.getElementById("travelDate").value =
            String(booking.travelDate ?? "").substring(0, 10);

        document.getElementById("ticketFare").value =
            booking.ticketFare ?? "";

        // Reload booked seats while excluding this booking's own seat
        await loadAvailableSeats();

        // Restore current seat selection
        if (booking.seatNumber != null) {
            selectSeat(Number(booking.seatNumber));
        }

    } catch (error) {
        console.error(error);
        showMessage("Unable to load booking details.", "danger");
    }
}

// ==========================================
// DELETE BOOKING
// ==========================================

async function deleteBooking(id) {
    if (!confirm(`Are you sure you want to delete booking #${id}?`)) {
        return;
    }

    try {
        const response = await fetch(`${API}/${id}`, {
            method: "DELETE"
        });

        if (!response.ok) {
            throw new Error("Failed to delete booking.");
        }

        showMessage(`Booking #${id} deleted successfully!`);

        await loadAllBookings();
        await loadDashboard();

    } catch (error) {
        console.error(error);
        showMessage("Unable to delete booking.", "danger");
    }
}

// ==========================================
// CREATE / UPDATE BOOKING
// ==========================================

document.getElementById("busBookingForm")?.addEventListener("submit", async function(event) {
    event.preventDefault();

    if (seatLoading) {
        showMessage("Please wait until seats finish loading.", "warning");
        return;
    }

    if (!selectedSeat || !document.getElementById("seatNumber").value) {
        showMessage("Please select an available seat.", "warning");
        return;
    }

    if (bookedSeats.includes(Number(selectedSeat))) {
        showMessage("This seat is already booked. Select another seat.", "warning");
        return;
    }

    const isEditing = editingBookingId !== null;

    const bookingData = {
        passengerName: document.getElementById("passengerName").value.trim(),
        busNumber: document.getElementById("busNumber").value.trim(),
        busType: document.getElementById("busType").value,
        source: document.getElementById("source").value.trim(),
        destination: document.getElementById("destination").value.trim(),
        travelDate: document.getElementById("travelDate").value,
        seatNumber: Number(selectedSeat),
        ticketFare: Number(document.getElementById("ticketFare").value)
    };

    const saveButton = document.getElementById("saveBookingBtn");

    saveButton.disabled = true;
    saveButton.textContent = "Saving...";

    try {
        const url = isEditing
            ? `${API}/${editingBookingId}`
            : API;

        const response = await fetch(url, {
            method: isEditing ? "PUT" : "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(bookingData)
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(errorText || "Booking could not be saved.");
        }

        const savedBooking = await response.json();

        if (isEditing) {
            showMessage(
                `Booking #${getBookingId(savedBooking)} updated successfully!`,
                "success"
            );
        } else {
            showMessage(
                `🎉 BOOKING CONFIRMED! Booking ID: #${getBookingId(savedBooking)} | Passenger: ${savedBooking.passengerName} | Bus: ${savedBooking.busNumber} | Seat: ${savedBooking.seatNumber} | Fare: ${formatCurrency(savedBooking.ticketFare)}`,
                "success"
            );
        }

        hideBookingForm();

        await loadAllBookings();
        await loadDashboard();

        showSection("allBookingsSection");

    } catch (error) {
        console.error("Save booking error:", error);
        showMessage(error.message || "Unable to save booking.", "danger");

    } finally {
        saveButton.disabled = false;
        saveButton.textContent = editingBookingId !== null
            ? "Update Booking"
            : "Save Booking";
    }
});

// ==========================================
// ALL BOOKINGS
// ==========================================

async function loadAllBookings() {
    try {
        allBookingsCache = await fetchBookings();
        renderBookingResults();

    } catch (error) {
        console.error(error);
        showMessage("Unable to load bookings.", "danger");
    }
}

function displayAllBookings(bookings) {
    const table = document.getElementById("allBookingsTable");

    if (!table) return;

    if (!bookings.length) {
        table.innerHTML = `
            <tr>
                <td colspan="10" class="text-center text-muted">
                    No bookings found.
                </td>
            </tr>
        `;
        return;
    }

    table.innerHTML = bookings.map(booking => `
        <tr>
            <td>${escapeHTML(getBookingId(booking))}</td>
            <td>${escapeHTML(booking.passengerName)}</td>
            <td>${escapeHTML(booking.busNumber)}</td>
            <td>${escapeHTML(formatBusType(booking.busType))}</td>
            <td>${escapeHTML(booking.source)}</td>
            <td>${escapeHTML(booking.destination)}</td>
            <td>${escapeHTML(booking.travelDate)}</td>
            <td>${escapeHTML(booking.seatNumber)}</td>
            <td>${formatCurrency(booking.ticketFare)}</td>
            <td>
                <button class="btn btn-sm btn-info mb-1"
                    onclick="viewTicket(${getBookingId(booking)})">
                    Ticket
                </button>

                <button class="btn btn-sm btn-warning mb-1"
                    onclick="editBooking(${getBookingId(booking)})">
                    Edit
                </button>

                <button class="btn btn-sm btn-danger mb-1"
                    onclick="deleteBooking(${getBookingId(booking)})">
                    Delete
                </button>
            </td>
        </tr>
    `).join("");
}

// ==========================================
// SEARCH
// ==========================================

function searchBookings() {
    currentSearch =
        document.getElementById("bookingSearch")?.value.trim().toLowerCase() || "";

    renderBookingResults();
}

function clearBookingSearch() {
    const input = document.getElementById("bookingSearch");

    if (input) {
        input.value = "";
    }

    currentSearch = "";
    renderBookingResults();
}

// ==========================================
// FILTERS
// ==========================================

function applyFilters() {
    activeFilters.busType =
        document.getElementById("filterBusType")?.value || "";

    activeFilters.travelDate =
        document.getElementById("filterTravelDate")?.value || "";

    activeFilters.source =
        document.getElementById("filterSource")?.value.trim().toLowerCase() || "";

    activeFilters.destination =
        document.getElementById("filterDestination")?.value.trim().toLowerCase() || "";

    renderBookingResults();
}

function resetFilters() {
    document.getElementById("filterBusType").value = "";
    document.getElementById("filterTravelDate").value = "";
    document.getElementById("filterSource").value = "";
    document.getElementById("filterDestination").value = "";

    activeFilters = {
        busType: "",
        travelDate: "",
        source: "",
        destination: ""
    };

    renderBookingResults();
}

// ==========================================
// FILTER LOGIC
// ==========================================

function getFilteredBookings() {
    return allBookingsCache.filter(booking => {

        const searchMatch = !currentSearch ||
            [
                getBookingId(booking),
                booking.passengerName,
                booking.busNumber,
                booking.busType,
                booking.source,
                booking.destination,
                booking.travelDate,
                booking.seatNumber
            ]
            .join(" ")
            .toLowerCase()
            .includes(currentSearch);

        const typeMatch = !activeFilters.busType ||
            booking.busType === activeFilters.busType;

        const dateMatch = !activeFilters.travelDate ||
            String(booking.travelDate).substring(0, 10) === activeFilters.travelDate;

        const sourceMatch = !activeFilters.source ||
            String(booking.source || "").toLowerCase()
                .includes(activeFilters.source);

        const destinationMatch = !activeFilters.destination ||
            String(booking.destination || "").toLowerCase()
                .includes(activeFilters.destination);

        return searchMatch &&
            typeMatch &&
            dateMatch &&
            sourceMatch &&
            destinationMatch;
    });
}

// ==========================================
// SORTING
// ==========================================

function sortBookings() {
    renderBookingResults();
}

function getSortedBookings(bookings) {
    const sortValue = document.getElementById("bookingSort")?.value || "newest";

    const sorted = [...bookings];

    switch (sortValue) {
        case "newest":
            sorted.sort((a, b) =>
                Number(getBookingId(b)) - Number(getBookingId(a)));
            break;

        case "oldest":
            sorted.sort((a, b) =>
                Number(getBookingId(a)) - Number(getBookingId(b)));
            break;

        case "nameAsc":
            sorted.sort((a, b) =>
                String(a.passengerName || "").localeCompare(String(b.passengerName || "")));
            break;

        case "nameDesc":
            sorted.sort((a, b) =>
                String(b.passengerName || "").localeCompare(String(a.passengerName || "")));
            break;

        case "dateAsc":
            sorted.sort((a, b) =>
                String(a.travelDate).localeCompare(String(b.travelDate)));
            break;

        case "dateDesc":
            sorted.sort((a, b) =>
                String(b.travelDate).localeCompare(String(a.travelDate)));
            break;

        case "fareAsc":
            sorted.sort((a, b) =>
                Number(a.ticketFare || 0) - Number(b.ticketFare || 0));
            break;

        case "fareDesc":
            sorted.sort((a, b) =>
                Number(b.ticketFare || 0) - Number(a.ticketFare || 0));
            break;

        case "busAsc":
            sorted.sort((a, b) =>
                String(a.busNumber || "").localeCompare(String(b.busNumber || "")));
            break;
    }

    return sorted;
}

// ==========================================
// RENDER RESULTS
// ==========================================

function renderBookingResults() {
    const filtered = getFilteredBookings();
    const sorted = getSortedBookings(filtered);

    displayAllBookings(sorted);

    setText("searchResultCount", `${sorted.length} bookings found`);
}

// ==========================================
// CSV EXPORT
// ==========================================

function convertBookingsToCSV(bookings) {
    const headers = [
        "Booking ID",
        "Passenger Name",
        "Bus Number",
        "Bus Type",
        "Source",
        "Destination",
        "Travel Date",
        "Seat Number",
        "Ticket Fare"
    ];

    const rows = bookings.map(booking => [
        getBookingId(booking),
        booking.passengerName,
        booking.busNumber,
        formatBusType(booking.busType),
        booking.source,
        booking.destination,
        booking.travelDate,
        booking.seatNumber,
        booking.ticketFare
    ]);

    const escapeCSV = value =>
        `"${String(value ?? "").replace(/"/g, '""')}"`;

    return [
        headers.map(escapeCSV).join(","),
        ...rows.map(row => row.map(escapeCSV).join(","))
    ].join("\n");
}

function downloadBookingsCSV(bookings, filename) {
    const csv = convertBookingsToCSV(bookings);

    const blob = new Blob(["\uFEFF" + csv], {
        type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = filename;
    link.style.display = "none";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
}

function getExportDate() {
    return new Date().toISOString().split("T")[0];
}

function exportAllBookingsCSV() {
    downloadBookingsCSV(
        allBookingsCache,
        `BusGo_All_Bookings_${getExportDate()}.csv`
    );
}

function exportCurrentResultsCSV() {
    const bookings = getSortedBookings(getFilteredBookings());

    downloadBookingsCSV(
        bookings,
        `BusGo_Filtered_Bookings_${getExportDate()}.csv`
    );
}

// ==========================================
// VIEW TICKET
// ==========================================

async function viewTicket(id) {
    const booking = allBookingsCache.find(
        item => String(getBookingId(item)) === String(id)
    );

    if (!booking) {
        showMessage("Booking not found.", "warning");
        return;
    }

    const ticketHTML = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>BusGo Ticket</title>
            <style>
                body {
                    font-family: Arial, sans-serif;
                    padding: 25px;
                    background: #f1f5f9;
                }

                .ticket {
                    max-width: 480px;
                    margin: auto;
                    background: white;
                    padding: 25px;
                    border: 2px dashed #2563eb;
                    border-radius: 15px;
                }

                h2 {
                    text-align: center;
                    color: #2563eb;
                }

                .row {
                    display: flex;
                    justify-content: space-between;
                    gap: 15px;
                    padding: 10px 0;
                    border-bottom: 1px solid #eee;
                }

                .label {
                    color: #64748b;
                }

                .value {
                    font-weight: bold;
                    text-align: right;
                }

                .fare {
                    font-size: 20px;
                    color: #15803d;
                }

                button {
                    width: 100%;
                    padding: 12px;
                    margin-top: 20px;
                    border: none;
                    background: #2563eb;
                    color: white;
                    border-radius: 8px;
                    cursor: pointer;
                }

                @media print {
                    button {
                        display: none;
                    }
                    body {
                        background: white;
                    }
                }
            </style>
        </head>

        <body>
            <div class="ticket">

                <h2>🚌 BusGo</h2>
                <h3 style="text-align:center">Travel Ticket</h3>

                <div class="row">
                    <span class="label">Booking ID</span>
                    <span class="value">#${escapeHTML(getBookingId(booking))}</span>
                </div>

                <div class="row">
                    <span class="label">Passenger</span>
                    <span class="value">${escapeHTML(booking.passengerName)}</span>
                </div>

                <div class="row">
                    <span class="label">Bus Number</span>
                    <span class="value">${escapeHTML(booking.busNumber)}</span>
                </div>

                <div class="row">
                    <span class="label">Bus Type</span>
                    <span class="value">${escapeHTML(formatBusType(booking.busType))}</span>
                </div>

                <div class="row">
                    <span class="label">From</span>
                    <span class="value">${escapeHTML(booking.source)}</span>
                </div>

                <div class="row">
                    <span class="label">To</span>
                    <span class="value">${escapeHTML(booking.destination)}</span>
                </div>

                <div class="row">
                    <span class="label">Travel Date</span>
                    <span class="value">${escapeHTML(booking.travelDate)}</span>
                </div>

                <div class="row">
                    <span class="label">Seat Number</span>
                    <span class="value">${escapeHTML(booking.seatNumber)}</span>
                </div>

                <div class="row">
                    <span class="label">Ticket Fare</span>
                    <span class="value fare">${formatCurrency(booking.ticketFare)}</span>
                </div>

                <button onclick="window.print()">Print Ticket</button>

            </div>
        </body>
        </html>
    `;

    const ticketWindow = window.open("", "_blank");

    if (!ticketWindow) {
        showMessage("Please allow pop-ups to view your ticket.", "warning");
        return;
    }

    ticketWindow.document.open();
    ticketWindow.document.write(ticketHTML);
    ticketWindow.document.close();
}

// ==========================================
// NAVIGATION
// ==========================================

function showSection(sectionId) {
    document.querySelectorAll(".section").forEach(section => {
        section.style.display = "none";
    });

    const target = document.getElementById(sectionId);

    if (target) {
        target.style.display = "block";
    }
}

// ==========================================
// INITIALIZATION
// ==========================================

document.addEventListener("DOMContentLoaded", function() {

    // Fare changes
    document.getElementById("busType")?.addEventListener("change", updateFare);

    // Seat availability changes
    document.getElementById("busNumber")?.addEventListener("change", loadAvailableSeats);
    document.getElementById("travelDate")?.addEventListener("change", loadAvailableSeats);

    // Initial dashboard
    showSection("dashboardSection");
    loadDashboard();

});