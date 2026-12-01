
package com.example.bustravelbooking.service;

import com.example.bustravelbooking.BookingStatus;
import com.example.bustravelbooking.entity.BusBooking;
import com.example.bustravelbooking.repository.BusBookingRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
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

    // Validate required booking fields
    private void validateBooking(BusBooking booking) {

        if (booking.getPassengerName() == null
                || booking.getPassengerName().isBlank()) {
            throw new IllegalArgumentException("Passenger name is required");
        }

        if (booking.getBusNumber() == null
                || booking.getBusNumber().isBlank()) {
            throw new IllegalArgumentException("Bus number is required");
        }

        if (booking.getSource() == null
                || booking.getSource().isBlank()) {
            throw new IllegalArgumentException("Source is required");
        }

        if (booking.getDestination() == null
                || booking.getDestination().isBlank()) {
            throw new IllegalArgumentException("Destination is required");
        }

        if (booking.getTravelDate() == null) {
            throw new IllegalArgumentException("Travel date is required");
        }

        if (booking.getSeatNumber() == null
                || booking.getSeatNumber() <= 0) {
            throw new IllegalArgumentException("Valid seat number is required");
        }
    }

    // Check whether a seat is already occupied
    private void validateSeatAvailability(BusBooking booking) {

        boolean occupied =
                repository.existsByBusNumberAndTravelDateAndSeatNumberAndStatusNot(
                        booking.getBusNumber(),
                        booking.getTravelDate(),
                        booking.getSeatNumber(),
                        BookingStatus.CANCELLED
                );

        if (occupied) {
            throw new IllegalArgumentException(
                    "This seat is already booked for this bus and travel date"
            );
        }
    }

    // Create booking
    @Transactional
    public BusBooking createBooking(BusBooking booking) {

        validateBooking(booking);

        String busType = normalizeBusType(booking.getBusType());

        booking.setBusType(busType);
        booking.setBusNumber(booking.getBusNumber().trim().toUpperCase());
        booking.setTicketFare(calculateFare(busType));

        // New bookings are confirmed by default
        if (booking.getStatus() == null) {
            booking.setStatus(BookingStatus.CONFIRMED);
        }

        if (booking.getStatus() == BookingStatus.CANCELLED) {
            throw new IllegalArgumentException(
                    "New booking cannot be created as CANCELLED"
            );
        }

        validateSeatAvailability(booking);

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
    @Transactional
    public BusBooking updateBooking(Integer id, BusBooking updatedBooking) {

        BusBooking existing = getBookingById(id);

        if (existing.getStatus() == BookingStatus.CANCELLED) {
            throw new IllegalArgumentException(
                    "Cancelled bookings cannot be edited"
            );
        }

        validateBooking(updatedBooking);

        String busType = normalizeBusType(updatedBooking.getBusType());

        String busNumber = updatedBooking.getBusNumber()
                .trim()
                .toUpperCase();

        // Check if another active booking occupies this seat
        boolean occupied =
                repository.existsByBusNumberAndTravelDateAndSeatNumberAndBookingIdNotAndStatusNot(
                        busNumber,
                        updatedBooking.getTravelDate(),
                        updatedBooking.getSeatNumber(),
                        id,
                        BookingStatus.CANCELLED
                );

        if (occupied) {
            throw new IllegalArgumentException(
                    "This seat is already booked for this bus and travel date"
            );
        }

        existing.setPassengerName(updatedBooking.getPassengerName().trim());
        existing.setBusNumber(busNumber);
        existing.setBusType(busType);
        existing.setSource(updatedBooking.getSource().trim());
        existing.setDestination(updatedBooking.getDestination().trim());
        existing.setTravelDate(updatedBooking.getTravelDate());
        existing.setSeatNumber(updatedBooking.getSeatNumber());

        // Automatically calculate fare
        existing.setTicketFare(calculateFare(busType));

        // Preserve the existing booking status
        return repository.save(existing);
    }

    // Cancel booking without deleting it
    @Transactional
    public BusBooking cancelBooking(Integer id) {

        BusBooking booking = getBookingById(id);

        if (booking.getStatus() == BookingStatus.CANCELLED) {
            throw new IllegalArgumentException(
                    "Booking is already cancelled"
            );
        }

        booking.setStatus(BookingStatus.CANCELLED);

        return repository.save(booking);
    }

    // Delete booking permanently
    @Transactional
    public void deleteBooking(Integer id) {

        BusBooking booking = getBookingById(id);
        repository.delete(booking);
    }

    // Total bookings
    public long getTotalBookings() {
        return repository.count();
    }

    // Total confirmed bookings
    public long getConfirmedBookings() {
        return repository.countByStatus(BookingStatus.CONFIRMED);
    }

    // Total pending bookings
    public long getPendingBookings() {
        return repository.countByStatus(BookingStatus.PENDING);
    }

    // Total cancelled bookings
    public long getCancelledBookings() {
        return repository.countByStatus(BookingStatus.CANCELLED);
    }

    // ==========================================
    // TODAY'S BOOKINGS
    // ==========================================

    // Count bookings created today
    public long getTodayBookings() {

        LocalDate today = LocalDate.now();

        LocalDateTime start = today.atStartOfDay();
        LocalDateTime end = today.plusDays(1).atStartOfDay();

        return repository.countByBookingCreatedAtBetween(start, end);
    }
}
