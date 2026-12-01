
package com.example.bustravelbooking.controller;

import com.example.bustravelbooking.entity.BusBooking;
import com.example.bustravelbooking.service.BusBookingService;

import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/bus-bookings")
public class BusBookingController {

    private final BusBookingService service;

    public BusBookingController(BusBookingService service) {
        this.service = service;
    }

    // ==========================================
    // CREATE BOOKING
    // ==========================================

    @PostMapping
    public BusBooking createBooking(@RequestBody BusBooking booking) {
        return service.createBooking(booking);
    }

    // ==========================================
    // GET ALL BOOKINGS
    // ==========================================

    @GetMapping
    public List<BusBooking> getAllBookings() {
        return service.getAllBookings();
    }

    // ==========================================
    // GET BOOKING BY ID
    // ==========================================

    @GetMapping("/{id}")
    public BusBooking getBookingById(@PathVariable Integer id) {
        return service.getBookingById(id);
    }

    // ==========================================
    // UPDATE BOOKING
    // ==========================================

    @PutMapping("/{id}")
    public BusBooking updateBooking(
            @PathVariable Integer id,
            @RequestBody BusBooking booking) {

        return service.updateBooking(id, booking);
    }

    // ==========================================
    // CANCEL BOOKING
    // ==========================================

    @PatchMapping("/{id}/cancel")
    public BusBooking cancelBooking(@PathVariable Integer id) {
        return service.cancelBooking(id);
    }

    // ==========================================
    // DELETE BOOKING
    // ==========================================

    @DeleteMapping("/{id}")
    public Map<String, String> deleteBooking(@PathVariable Integer id) {

        service.deleteBooking(id);

        Map<String, String> response = new HashMap<>();
        response.put("message", "Booking deleted successfully");

        return response;
    }

    // ==========================================
    // DASHBOARD STATISTICS
    // ==========================================

    @GetMapping("/stats")
    public Map<String, Object> getStats() {

        Map<String, Object> stats = new HashMap<>();

        // Total bookings
        stats.put("totalBookings", service.getTotalBookings());

        // Bookings created today
        stats.put("todayBookings", service.getTodayBookings());

        // Confirmed booking revenue
        BigDecimal totalFare = service.getAllBookings().stream()
                .filter(b -> b.getStatus() != null)
                .filter(b -> b.getStatus().name().equals("CONFIRMED"))
                .map(BusBooking::getTicketFare)
                .filter(fare -> fare != null)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        stats.put("totalFare", totalFare);

        // Booking status counts
        stats.put("confirmedBookings", service.getConfirmedBookings());
        stats.put("pendingBookings", service.getPendingBookings());
        stats.put("cancelledBookings", service.getCancelledBookings());

        return stats;
    }
}
