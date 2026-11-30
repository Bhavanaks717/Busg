
package com.example.bustravelbooking.service;

import com.example.bustravelbooking.entity.BusBooking;
import com.example.bustravelbooking.repository.BusBookingRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.List;

@Service
public class BusBookingService {

    private final BusBookingRepository repository;

    private static final BigDecimal NON_SLEEPER_FARE =
            new BigDecimal("750.00");

    private static final BigDecimal SLEEPER_FARE =
            new BigDecimal("1250.00");

    public BusBookingService(BusBookingRepository repository) {
        this.repository = repository;
    }

    // Normalize and validate bus type
    private String normalizeBusType(String busType) {

        if (busType == null || busType.isBlank()) {
            throw new IllegalArgumentException("Bus type is required");
        }

        String type = busType.trim()
                .toUpperCase()
                .replace("-", "_")
                .replace(" ", "_");

        while (type.contains("__")) {
            type = type.replace("__", "_");
        }

        if (type.equals("NON_SLEEPER")) {
            return "NON_SLEEPER";
        }

        if (type.equals("SLEEPER")) {
            return "SLEEPER";
        }

        throw new IllegalArgumentException(
                "Invalid bus type. Choose SLEEPER or NON_SLEEPER"
        );
    }

    // Calculate fare based on bus type
    private BigDecimal calculateFare(String busType) {

        if (busType.equals("NON_SLEEPER")) {
            return NON_SLEEPER_FARE;
        }

        if (busType.equals("SLEEPER")) {
            return SLEEPER_FARE;
        }

        throw new IllegalArgumentException("Invalid bus type");
    }

    // Create booking
    public BusBooking createBooking(BusBooking booking) {

        String busType = normalizeBusType(booking.getBusType());

        booking.setBusType(busType);
        booking.setTicketFare(calculateFare(busType));

        return repository.save(booking);
    }

    // Get all bookings
    public List<BusBooking> getAllBookings() {
        return repository.findAll();
    }

    // Get booking by ID
    public BusBooking getBookingById(Integer id) {

        return repository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Booking not found: " + id));
    }

    // Update booking
    public BusBooking updateBooking(Integer id, BusBooking updatedBooking) {

        BusBooking existing = getBookingById(id);

        String busType = normalizeBusType(updatedBooking.getBusType());

        existing.setPassengerName(updatedBooking.getPassengerName());
        existing.setBusNumber(updatedBooking.getBusNumber());
        existing.setBusType(busType);
        existing.setSource(updatedBooking.getSource());
        existing.setDestination(updatedBooking.getDestination());
        existing.setTravelDate(updatedBooking.getTravelDate());
        existing.setSeatNumber(updatedBooking.getSeatNumber());

        // Automatically calculate fare from bus type
        existing.setTicketFare(calculateFare(busType));

        return repository.save(existing);
    }

    // Delete booking
    public void deleteBooking(Integer id) {

        BusBooking booking = getBookingById(id);
        repository.delete(booking);
    }

    // Total bookings
    public long getTotalBookings() {
        return repository.count();
    }
}
