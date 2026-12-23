# Hyperlocal Services Marketplace

A full-stack marketplace platform that connects customers with local service providers such as plumbers, electricians, cleaners, and appliance repair professionals.

## Problem Statement

Customers often struggle to find reliable local service providers, while service providers lack a structured platform to receive and manage service requests.

This project provides a centralized platform for service discovery, provider matching, booking management, payment tracking, and customer reviews.

## Core Features

- Customer registration and login
- Provider registration and profile management
- Service category management
- Provider service and pricing management
- Customer service requests
- Provider matching and booking
- Booking status tracking
- Payment record management
- Customer reviews and ratings
- JWT-based authentication
- Role-based authorization
- Global exception handling
- Input validation

## Technology Stack

### Frontend

- React.js
- TypeScript
- Vite
- Bootstrap
- Axios
- React Router

### Backend

- Java 17
- Spring Boot 3.5.16
- Spring Security
- JWT
- Spring Data JPA
- Hibernate
- Maven

### Database

- PostgreSQL 18

### Development Tools

- Visual Studio Code
- Git
- GitHub

## Project Structure

```text
hyperlocal-services-marketplace/
├── backend/
│   ├── src/
│   │   ├── main/
│   │   │   ├── java/
│   │   │   └── resources/
│   │   └── test/
│   └── pom.xml
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── vite.config.ts
│
├── docs/
│   ├── diagrams/
│   └── Database_Scheme.md
│
├── Problem_Statement.md
├── .env.example
├── CHANGELOG.md
├── LICENSE
└── README.md