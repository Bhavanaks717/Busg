package com.example.bustravelbooking.controller;

import com.example.bustravelbooking.entity.BusBooking;
import com.example.bustravelbooking.service.BusBookingService;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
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

    // Create booking
    @PostMapping
    public BusBooking createBooking(@RequestBody BusBooking booking) {
        return service.createBooking(booking);
    }

    // Get all bookings
    @GetMapping
    public List<BusBooking> getAllBookings() {
        return service.getAllBookings();
    }

    // Get booking by ID
    @GetMapping("/{id}")
    public BusBooking getBookingById(@PathVariable Integer id) {
        return service.getBookingById(id);
    }

    // Update booking
    @PutMapping("/{id}")
    public BusBooking updateBooking(
            @PathVariable Integer id,
            @RequestBody BusBooking booking) {
        return service.updateBooking(id, booking);
    }

    // Delete booking
    @DeleteMapping("/{id}")
    public Map<String, String> deleteBooking(@PathVariable Integer id) {
        service.deleteBooking(id);

        Map<String, String> response = new HashMap<>();
        response.put("message", "Booking deleted successfully");
        return response;
    }

    // Dashboard statistics
    @GetMapping("/stats")
    public Map<String, Object> getStats() {

        List<BusBooking> bookings = service.getAllBookings();

        long totalBookings = bookings.size();

        long todayBookings = bookings.stream()
                .filter(b -> b.getBookingCreatedAt() != null)
                .filter(b -> b.getBookingCreatedAt()
                        .toLocalDate().equals(LocalDate.now()))
                .count();

        BigDecimal totalFare = bookings.stream()
                .map(BusBooking::getTicketFare)
                .filter(fare -> fare != null)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, Object> stats = new HashMap<>();
        stats.put("totalBookings", totalBookings);
        stats.put("todayBookings", todayBookings);
        stats.put("totalFare", totalFare);

        return stats;
    }
}