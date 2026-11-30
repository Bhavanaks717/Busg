package com.example.bustravelbooking.repository;

import com.example.bustravelbooking.entity.BusBooking;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface BusBookingRepository extends JpaRepository<BusBooking, Integer> {
}