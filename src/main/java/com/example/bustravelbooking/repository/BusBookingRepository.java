
package com.example.bustravelbooking.repository;

import com.example.bustravelbooking.BookingStatus;
import com.example.bustravelbooking.entity.BusBooking;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface BusBookingRepository extends JpaRepository<BusBooking, Integer> {

    // Find bookings for a particular bus and travel date
    List<BusBooking> findByBusNumberAndTravelDate(
            String busNumber,
            LocalDate travelDate
    );

    // Find active bookings for a particular bus and travel date
    List<BusBooking> findByBusNumberAndTravelDateAndStatus(
            String busNumber,
            LocalDate travelDate,
            BookingStatus status
    );

    // Check whether a seat is already occupied by an active booking
    boolean existsByBusNumberAndTravelDateAndSeatNumberAndStatusNot(
            String busNumber,
            LocalDate travelDate,
            Integer seatNumber,
            BookingStatus status
    );

    // Check seat occupancy while excluding the booking being edited
    boolean existsByBusNumberAndTravelDateAndSeatNumberAndBookingIdNotAndStatusNot(
            String busNumber,
            LocalDate travelDate,
            Integer seatNumber,
            Integer bookingId,
            BookingStatus status
    );

    // Count bookings by status
    long countByStatus(BookingStatus status);

    // Count bookings created during a date-time range
    long countByBookingCreatedAtBetween(
            LocalDateTime start,
            LocalDateTime end
    );
}
