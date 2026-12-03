# BusGo – Bus Travel Booking Management System

## Project Overview

BusGo is a web-based bus travel booking management system developed using Java and Spring Boot. It provides a REST API and a web interface for managing bus booking information.

## Technologies Used

- Java 21
- Spring Boot 3.5.7
- Spring Web
- Spring Data JPA
- Hibernate
- H2 Database
- HTML5
- CSS3
- JavaScript
- Maven
- Docker

## Features

- Bus booking management
- Create, view, update and delete bookings
- REST API integration
- Booking statistics
- Input validation
- Persistent H2 database storage
- Web-based frontend

## REST API Endpoints

Base URL: `/api/v1/bus-bookings`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/bus-bookings` | Create a booking |
| GET | `/api/v1/bus-bookings` | Get all bookings |
| GET | `/api/v1/bus-bookings/{id}` | Get booking by ID |
| PUT | `/api/v1/bus-bookings/{id}` | Update a booking |
| DELETE | `/api/v1/bus-bookings/{id}` | Delete a booking |
| GET | `/api/v1/bus-bookings/stats` | Get booking statistics |

## Database Configuration

BusGo uses an H2 file-based database.

- Database: `bus_travel_db`
- Username: `sa`
- Password: Empty by default
- H2 Console: `http://localhost:8080/h2-console`

JDBC URL:

`jdbc:h2:file:./data/bus_travel_db`

## Project Structure

```text
Busg/
├── src/
│   └── main/
│       ├── java/
│       │   └── com/example/bustravelbooking/
│       │       ├── controller/
│       │       ├── dto/
│       │       ├── entity/
│       │       ├── repository/
│       │       ├── service/
│       │       └── BusTravelBookingApplication.java
│       └── resources/
│           ├── application.properties
│           └── static/
│               ├── index.html
│               ├── api-guide.html
│               ├── css/
│               └── js/
├── Dockerfile
├── pom.xml
└── README.md
```

## Installation and Setup

### Requirements

- Java 21
- Maven
- Git

### Clone the Repository

```bash
git clone https://github.com/Bhavanaks717/Busg.git
cd Busg
```

### Run the Application

```bash
mvn spring-boot:run
```

Open the application:

`http://localhost:8080/`

## Run Using Docker

Build the Docker image:

```bash
docker build -t busgo .
```

Run the container:

```bash
docker run -d -p 8080:8080 --name busgo-app -v busgo-data:/app/data busgo
```

The Docker volume helps preserve database files when the container is replaced.

## Project Information

- Project Name: BusGo
- Project Type: Java Full Stack Mini Project
- Backend: Spring Boot REST API
- Frontend: HTML, CSS and JavaScript
- Database: H2
- Repository: https://github.com/Bhavanaks717/Busg

## Future Enhancements

- Online payment integration
- User authentication
- Email notifications
- Advanced booking reports
