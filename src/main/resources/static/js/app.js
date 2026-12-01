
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

function formatDate(date) {
    if (!date) return "-";
    return date;
}

function formatFare(fare) {
    return `₹${Number(fare || 0).toLocaleString("en-IN")}`;
}

// Handles different possible ID field names
function getBookingId(booking) {
    return booking?.id ??
           booking?.bookingId ??
           booking?.bookingID ??
           booking?.booking_id ??
           null;
}

// ==========================================
// SUCCESS / ERROR MESSAGES
// ==========================================

function showMessage(message, type = "success") {
    // Support either alertBox or messageBox in index.html
    const box =
        document.getElementById("alertBox") ||
        document.getElementById("messageBox");

    if (!box) {
        alert(message);
        return;
    }

    const alertType = type === "error" ? "danger" : "success";

    box.innerHTML = `
        <div class="alert alert-${alertType} alert-dismissible fade show shadow-sm"
             role="alert">
            <strong>${type === "error" ? "Error!" : "Success!"}</strong>
            ${escapeHTML(message)}
            <button type="button"
                    class="btn-close"
                    data-bs-dismiss="alert"
                    aria-label="Close">
            </button>
        </div>
    `;

    box.style.display = "block";

    // Automatically remove message after 6 seconds
    setTimeout(() => {
        box.innerHTML = "";
    }, 6000);
}

// ==========================================
// API REQUEST
// ==========================================

async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {})
        },
        ...options
    });

    if (!response.ok) {
        const message = await response.text();
        throw new Error(message || `HTTP ${response.status}`);
    }

    if (response.status === 204) {
        return null;
    }

    const text = await response.text();
    return text ? JSON.parse(text) : null;
}

// ==========================================
// NAVIGATION
// ==========================================

function showSection(sectionId) {
    document.querySelectorAll(".section").forEach(section => {
        section.classList.remove("active");
    });

    const section = document.getElementById(sectionId);

    if (section) {
        section.classList.add("active");
    }
}

function showDashboard() {
    showSection("dashboardSection");
    loadDashboard();
    setActiveLink(0);
}

function showNewBooking() {
    showSection("bookingFormSection");
    showBookingForm();
    setActiveLink(1);
}

function showAllBookings() {
    showSection("allBookingsSection");
    loadAllBookings();
    setActiveLink(2);
}

function setActiveLink(index) {
    document.querySelectorAll(".nav-link").forEach(link => {
        link.classList.remove("active");
    });

    const links = document.querySelectorAll(".nav-link");

    if (links[index]) {
        links[index].classList.add("active");
    }
}

// ==========================================
// DASHBOARD
// ==========================================

async function loadDashboard() {
    try {
        const bookings = await apiRequest(API);

        const totalBookings = bookings.length;

        const today = new Date().toISOString().split("T")[0];

        const todayBookings = bookings.filter(booking =>
            booking.travelDate === today
        ).length;

        const totalFare = bookings
            .filter(booking => booking.status !== "CANCELLED")
            .reduce((sum, booking) =>
                sum + Number(booking.ticketFare || 0), 0
            );

        const upcomingJourneys = bookings.filter(booking =>
            booking.travelDate >= today &&
            booking.status !== "CANCELLED"
        ).length;

        setText("totalBookings", totalBookings);
        setText("todayBookings", todayBookings);
        setText("totalFare", formatFare(totalFare));
        setText("upcomingJourneys", upcomingJourneys);

        renderRecentBookings(bookings);

    } catch (error) {
        console.error("Dashboard error:", error);
        showMessage("Unable to load dashboard.", "error");
    }
}

function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = value;
    }
}

function renderRecentBookings(bookings) {
    const table = document.getElementById("recentBookingsTable");

    if (!table) return;

    if (!bookings.length) {
        table.innerHTML = `
            <tr>
                <td colspan="8">No bookings available.</td>
            </tr>
        `;
        return;
    }

    const sorted = [...bookings].sort((a, b) =>
        Number(getBookingId(b) || 0) -
        Number(getBookingId(a) || 0)
    );

    table.innerHTML = sorted.slice(0, 5).map(booking => `
        <tr>
            <td>${getBookingId(booking) ?? "-"}</td>
            <td>${escapeHTML(booking.passengerName)}</td>
            <td>${escapeHTML(booking.busNumber)}</td>
            <td>
                ${escapeHTML(booking.source)}
                →
                ${escapeHTML(booking.destination)}
            </td>
            <td>${formatDate(booking.travelDate)}</td>
            <td>${escapeHTML(booking.seatNumber)}</td>
            <td>${formatFare(booking.ticketFare)}</td>
            <td>${statusBadge(booking.status)}</td>
        </tr>
    `).join("");
}

// ==========================================
// ALL BOOKINGS
// ==========================================

async function loadAllBookings() {
    try {
        allBookingsCache = await apiRequest(API);
        applyFiltersAndSort();

    } catch (error) {
        console.error("Load bookings error:", error);
        showMessage("Unable to load bookings.", "error");
    }
}

function renderBookings(bookings) {
    const table = document.getElementById("allBookingsTable");

    if (!table) return;

    if (!bookings.length) {
        table.innerHTML = `
            <tr>
                <td colspan="11">No bookings found.</td>
            </tr>
        `;
        setText("searchResultCount", "0 bookings found");
        return;
    }

    table.innerHTML = bookings.map(booking => {
        const id = getBookingId(booking);

        return `
            <tr>
                <td><strong>#${id ?? "Unavailable"}</strong></td>

                <td>${escapeHTML(booking.passengerName)}</td>
                <td>${escapeHTML(booking.busNumber)}</td>
                <td>${formatBusType(booking.busType)}</td>
                <td>${escapeHTML(booking.source)}</td>
                <td>${escapeHTML(booking.destination)}</td>
                <td>${formatDate(booking.travelDate)}</td>
                <td>${escapeHTML(booking.seatNumber)}</td>
                <td>${formatFare(booking.ticketFare)}</td>
                <td>${statusBadge(booking.status)}</td>

                <td>
                    <div class="action-buttons">

                        <button
                            class="btn btn-secondary"
                            ${id == null ? "disabled" : ""}
                            onclick="editBooking(${id})">
                            Edit
                        </button>

                        <button
                            class="btn btn-danger"
                            ${id == null ? "disabled" : ""}
                            onclick="deleteBooking(${id})">
                            Delete
                        </button>

                    </div>
                </td>
            </tr>
        `;
    }).join("");

    setText(
        "searchResultCount",
        `${bookings.length} bookings found`
    );
}

// ==========================================
// STATUS BADGE
// ==========================================

function statusBadge(status) {
    const value = status || "CONFIRMED";

    return `
        <span class="status-badge ${value.toLowerCase()}">
            ${escapeHTML(value)}
        </span>
    `;
}

// ==========================================
// DELETE BOOKING
// ==========================================

async function deleteBooking(id) {
    if (id === undefined || id === null || id === "") {
        showMessage("Booking ID is missing!", "error");
        return;
    }

    const confirmed = confirm(
        `Delete booking ID ${id}?\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    try {
        await apiRequest(`${API}/${id}`, {
            method: "DELETE"
        });

        showMessage(
            `Booking ID ${id} deleted successfully!`,
            "success"
        );

        await loadAllBookings();
        await loadDashboard();

    } catch (error) {
        console.error("Delete error:", error);

        showMessage(
            `Failed to delete booking ID ${id}.`,
            "error"
        );
    }
}

// ==========================================
// EDIT BOOKING
// ==========================================

async function editBooking(id) {
    if (id == null) {
        showMessage("Booking ID is unavailable.", "error");
        return;
    }

    try {
        const booking = await apiRequest(`${API}/${id}`);

        editingBookingId = id;

        showSection("bookingFormSection");
        setActiveLink(1);

        setText("bookingFormTitle", `Edit Booking #${id}`);

        document.getElementById("passengerName").value =
            booking.passengerName || "";

        document.getElementById("busNumber").value =
            booking.busNumber || "";

        document.getElementById("busType").value =
            booking.busType || "";

        document.getElementById("source").value =
            booking.source || "";

        document.getElementById("destination").value =
            booking.destination || "";

        document.getElementById("travelDate").value =
            booking.travelDate || "";

        document.getElementById("seatNumber").value =
            booking.seatNumber || "";

        document.getElementById("ticketFare").value =
            booking.ticketFare || "";

        selectedSeat = booking.seatNumber || null;

        setText(
            "selectedSeatDisplay",
            `Selected Seat: ${selectedSeat || "None"}`
        );

        await loadAvailableSeats();

    } catch (error) {
        console.error("Edit error:", error);
        showMessage("Unable to load booking for editing.", "error");
    }
}

// ==========================================
// NEW BOOKING FORM
// ==========================================

function showBookingForm() {
    editingBookingId = null;
    selectedSeat = null;
    bookedSeats = [];

    const form = document.getElementById("busBookingForm");

    if (form) {
        form.reset();
    }

    setText("bookingFormTitle", "New Bus Booking");
    setText("selectedSeatDisplay", "Selected Seat: None");

    const seatNumber = document.getElementById("seatNumber");
    const fare = document.getElementById("ticketFare");

    if (seatNumber) seatNumber.value = "";
    if (fare) fare.value = "";

    const seatLayout = document.getElementById("seatLayout");

    if (seatLayout) {
        seatLayout.innerHTML = `
            <p class="seat-empty-message">
                Enter bus number and travel date to load seats.
            </p>
        `;
    }
}

// ==========================================
// SAVE / UPDATE BOOKING
// ==========================================

async function saveBooking(event) {
    event.preventDefault();

    const booking = {
        passengerName:
            document.getElementById("passengerName").value.trim(),

        busNumber:
            document.getElementById("busNumber").value.trim(),

        busType:
            document.getElementById("busType").value,

        source:
            document.getElementById("source").value.trim(),

        destination:
            document.getElementById("destination").value.trim(),

        travelDate:
            document.getElementById("travelDate").value,

        seatNumber:
            document.getElementById("seatNumber").value,

        ticketFare:
            Number(document.getElementById("ticketFare").value)
    };

    if (!booking.seatNumber) {
        showMessage("Please select a seat.", "error");
        return;
    }

    try {
        if (editingBookingId !== null) {
            const currentId = editingBookingId;

            await apiRequest(`${API}/${currentId}`, {
                method: "PUT",
                body: JSON.stringify(booking)
            });

            showMessage(
                `Booking ID ${currentId} updated successfully!`,
                "success"
            );

        } else {
            await apiRequest(API, {
                method: "POST",
                body: JSON.stringify(booking)
            });

            showMessage(
                "Your registration is successfully confirmed!",
                "success"
            );
        }

        editingBookingId = null;

        // Return to dashboard after successful save
        showSection("dashboardSection");
        setActiveLink(0);

        await loadDashboard();
        await loadAllBookings();

    } catch (error) {
        console.error("Save booking error:", error);

        showMessage(
            error.message || "Failed to save booking.",
            "error"
        );
    }
}

// ==========================================
// SEAT SELECTION
// ==========================================

async function loadAvailableSeats() {
    const busNumber =
        document.getElementById("busNumber")?.value.trim();

    const travelDate =
        document.getElementById("travelDate")?.value;

    if (!busNumber || !travelDate) return;

    const layout = document.getElementById("seatLayout");

    if (!layout) return;

    seatLoading = true;

    layout.innerHTML = `
        <p class="seat-empty-message">Loading seats...</p>
    `;

    try {
        const bookings = await apiRequest(API);

        bookedSeats = bookings
            .filter(booking =>
                booking.busNumber === busNumber &&
                booking.travelDate === travelDate &&
                booking.status !== "CANCELLED" &&
                getBookingId(booking) !== editingBookingId
            )
            .map(booking => String(booking.seatNumber));

        renderSeatLayout();

    } catch (error) {
        console.error("Seat loading error:", error);

        layout.innerHTML = `
            <p class="seat-empty-message">
                Unable to load seats.
            </p>
        `;

    } finally {
        seatLoading = false;
    }
}

function renderSeatLayout() {
    const layout = document.getElementById("seatLayout");

    if (!layout) return;

    let html = `
        <div class="driver-box">🚘 Driver</div>
        <div class="seat-grid">
    `;

    for (let i = 1; i <= TOTAL_SEATS; i++) {
        const seat = String(i);

        const isBooked = bookedSeats.includes(seat);
        const isSelected = selectedSeat === seat;

        let seatClass = "available";

        if (isBooked) {
            seatClass = "booked";
        }

        if (isSelected) {
            seatClass = "selected";
        }

        html += `
            <button
                type="button"
                class="seat ${seatClass}"
                ${isBooked ? "disabled" : ""}
                onclick="selectSeat('${seat}')">
                ${seat}
            </button>
        `;
    }

    html += `</div>`;

    layout.innerHTML = html;
}

function selectSeat(seat) {
    if (bookedSeats.includes(String(seat))) {
        showMessage("This seat is already booked.", "error");
        return;
    }

    selectedSeat = String(seat);

    const seatNumberInput =
        document.getElementById("seatNumber");

    if (seatNumberInput) {
        seatNumberInput.value = selectedSeat;
    }

    setText(
        "selectedSeatDisplay",
        `Selected Seat: ${selectedSeat}`
    );

    renderSeatLayout();
    calculateFare();
}

// ==========================================
// FARE CALCULATION
// ==========================================

function calculateFare() {
    const busType =
        document.getElementById("busType")?.value;

    const fareInput =
        document.getElementById("ticketFare");

    if (!fareInput) return;

    let fare = 0;

    if (busType === "NON_SLEEPER") {
        fare = 500;
    } else if (busType === "SLEEPER") {
        fare = 1000;
    }

    fareInput.value = fare;
}

// ==========================================
// SEARCH / FILTER / SORT
// ==========================================

function applyFiltersAndSort() {
    let bookings = [...allBookingsCache];

    // SEARCH
    if (currentSearch) {
        const search = currentSearch.toLowerCase();

        bookings = bookings.filter(booking =>
            [
                getBookingId(booking),
                booking.passengerName,
                booking.busNumber,
                booking.source,
                booking.destination,
                booking.seatNumber,
                booking.status
            ].some(value =>
                String(value || "").toLowerCase().includes(search)
            )
        );
    }

    // BUS TYPE FILTER
    if (activeFilters.busType) {
        bookings = bookings.filter(booking =>
            booking.busType === activeFilters.busType
        );
    }

    // DATE FILTER
    if (activeFilters.travelDate) {
        bookings = bookings.filter(booking =>
            booking.travelDate === activeFilters.travelDate
        );
    }

    // SOURCE FILTER
    if (activeFilters.source) {
        bookings = bookings.filter(booking =>
            booking.source?.toLowerCase().includes(
                activeFilters.source.toLowerCase()
            )
        );
    }

    // DESTINATION FILTER
    if (activeFilters.destination) {
        bookings = bookings.filter(booking =>
            booking.destination?.toLowerCase().includes(
                activeFilters.destination.toLowerCase()
            )
        );
    }

    // SORT
    const sortValue =
        document.getElementById("bookingSort")?.value;

    switch (sortValue) {
        case "newest":
            bookings.sort((a, b) =>
                Number(getBookingId(b) || 0) -
                Number(getBookingId(a) || 0)
            );
            break;

        case "oldest":
            bookings.sort((a, b) =>
                Number(getBookingId(a) || 0) -
                Number(getBookingId(b) || 0)
            );
            break;

        case "nameAsc":
            bookings.sort((a, b) =>
                (a.passengerName || "").localeCompare(
                    b.passengerName || ""
                )
            );
            break;

        case "nameDesc":
            bookings.sort((a, b) =>
                (b.passengerName || "").localeCompare(
                    a.passengerName || ""
                )
            );
            break;

        case "dateAsc":
            bookings.sort((a, b) =>
                (a.travelDate || "").localeCompare(
                    b.travelDate || ""
                )
            );
            break;

        case "dateDesc":
            bookings.sort((a, b) =>
                (b.travelDate || "").localeCompare(
                    a.travelDate || ""
                )
            );
            break;

        case "fareAsc":
            bookings.sort((a, b) =>
                Number(a.ticketFare) - Number(b.ticketFare)
            );
            break;

        case "fareDesc":
            bookings.sort((a, b) =>
                Number(b.ticketFare) - Number(a.ticketFare)
            );
            break;

        case "busAsc":
            bookings.sort((a, b) =>
                (a.busNumber || "").localeCompare(
                    b.busNumber || ""
                )
            );
            break;
    }

    renderBookings(bookings);
}

// ==========================================
// RESET FILTERS
// ==========================================

function resetFilters() {
    currentSearch = "";

    activeFilters = {
        busType: "",
        travelDate: "",
        source: "",
        destination: ""
    };

    setInputValue("bookingSearch", "");
    setInputValue("filterBusType", "");
    setInputValue("filterTravelDate", "");
    setInputValue("filterSource", "");
    setInputValue("filterDestination", "");

    applyFiltersAndSort();
}

function setInputValue(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.value = value;
    }
}

// ==========================================
// CSV EXPORT
// ==========================================

function exportBookingsCSV() {
    if (!allBookingsCache.length) {
        showMessage("No bookings available for export.", "error");
        return;
    }

    const headers = [
        "Booking ID",
        "Passenger",
        "Bus Number",
        "Bus Type",
        "Source",
        "Destination",
        "Travel Date",
        "Seat Number",
        "Fare",
        "Status"
    ];

    const rows = allBookingsCache.map(booking => [
        getBookingId(booking),
        booking.passengerName,
        booking.busNumber,
        booking.busType,
        booking.source,
        booking.destination,
        booking.travelDate,
        booking.seatNumber,
        booking.ticketFare,
        booking.status
    ]);

    const csv = [headers, ...rows]
        .map(row =>
            row.map(value =>
                `"${String(value ?? "").replace(/"/g, '""')}"`
            ).join(",")
        )
        .join("\n");

    const blob = new Blob([csv], {
        type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = "BusGo_Bookings.csv";
    link.click();

    URL.revokeObjectURL(url);

    showMessage("CSV exported successfully!", "success");
}

// ==========================================
// HTML SAFETY
// ==========================================

function escapeHTML(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// ==========================================
// EVENT LISTENERS
// ==========================================

document.addEventListener("DOMContentLoaded", () => {

    // BOOKING FORM
    const form = document.getElementById("busBookingForm");

    if (form) {
        form.addEventListener("submit", saveBooking);
    }

    // SEAT LOADING
    const busNumber = document.getElementById("busNumber");
    const travelDate = document.getElementById("travelDate");
    const busType = document.getElementById("busType");

    if (busNumber) {
        busNumber.addEventListener("input", loadAvailableSeats);
    }

    if (travelDate) {
        travelDate.addEventListener("change", loadAvailableSeats);
    }

    if (busType) {
        busType.addEventListener("change", calculateFare);
    }

    // SEARCH
    const search = document.getElementById("bookingSearch");

    if (search) {
        search.addEventListener("input", event => {
            currentSearch = event.target.value;
            applyFiltersAndSort();
        });
    }

    // BUS TYPE FILTER
    const filterBusType =
        document.getElementById("filterBusType");

    if (filterBusType) {
        filterBusType.addEventListener("change", event => {
            activeFilters.busType = event.target.value;
            applyFiltersAndSort();
        });
    }

    // DATE FILTER
    const filterTravelDate =
        document.getElementById("filterTravelDate");

    if (filterTravelDate) {
        filterTravelDate.addEventListener("change", event => {
            activeFilters.travelDate = event.target.value;
            applyFiltersAndSort();
        });
    }

    // SOURCE FILTER
    const filterSource =
        document.getElementById("filterSource");

    if (filterSource) {
        filterSource.addEventListener("input", event => {
            activeFilters.source = event.target.value;
            applyFiltersAndSort();
        });
    }

    // DESTINATION FILTER
    const filterDestination =
        document.getElementById("filterDestination");

    if (filterDestination) {
        filterDestination.addEventListener("input", event => {
            activeFilters.destination = event.target.value;
            applyFiltersAndSort();
        });
    }

    // SORT
    const bookingSort =
        document.getElementById("bookingSort");

    if (bookingSort) {
        bookingSort.addEventListener("change", applyFiltersAndSort);
    }

    // RESET FILTERS
    const resetButton =
        document.getElementById("resetFiltersBtn");

    if (resetButton) {
        resetButton.addEventListener("click", resetFilters);
    }

    // EXPORT
    const exportButton =
        document.getElementById("exportCSVBtn");

    if (exportButton) {
        exportButton.addEventListener("click", exportBookingsCSV);
    }

    // INITIAL LOAD
    loadDashboard();
    loadAllBookings();
});
