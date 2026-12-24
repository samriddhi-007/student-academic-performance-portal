# Student Academic Performance Portal

## Project Overview

The Student Academic Performance Portal is a web-based application designed to simplify the management and accessibility of students' internal assessment (CT) marks.

The system provides separate interfaces for students and teachers, allowing teachers to manage assessment marks and students to view their academic performance through a simple and user-friendly platform.

The project aims to reduce manual record management and improve transparency between students and faculty.

## Project Objectives

- Digitize the management of internal assessment marks.
- Reduce manual paperwork and record maintenance.
- Provide separate interfaces for students and teachers.
- Simplify the process of entering and accessing marks.
- Improve accessibility and transparency of academic records.
- Provide a centralized platform for academic performance management.

## Key Features

### Homepage and Login

- Common homepage for students and teachers.
- Role selection for accessing respective login pages.
- Student login interface using roll number and password.
- Teacher login interface using email ID and password.
- Redirection to respective dashboards.
- Logout navigation to the homepage.

### Teacher Dashboard

- Selection of college year, department, section and subject.
- Display of students belonging to the selected class.
- Entry of CT1 and CT2 assessment marks.
- Validation of entered marks.
- Save Draft and Publish interface.
- Organized student records in tabular format.

### Student Dashboard

- Retrieval of academic records using roll number.
- Display of student details, including name, branch, semester and section.
- Subject-wise internal assessment marks.
- Display of obtained marks and maximum marks.
- Error handling for invalid inputs and unsuccessful requests.

### Database Management

- Storage of student information.
- Storage of subject-wise assessment marks.
- Unique identification of students through roll numbers.
- Relationship between student records and assessment marks.
- Prevention of duplicate assessment records.

## Technologies Used

| Technology | Purpose |
| HTML | Structure of web pages |
| CSS | Styling and user interface design |
| JavaScript | DOM manipulation, validation and API communication |
| Python | Backend programming |
| FastAPI | REST API development |
| PostgreSQL | Database management |
| VS Code | Code development |

## Database

The application uses PostgreSQL for managing academic records.

### Students Table

- Student ID
- Roll Number
- Name
- Branch
- Semester
- Section

### Marks Table

- Mark ID
- Student ID
- Subject
- Assessment Name
- Marks Obtained
- Total Marks

## User Interface

The application follows a minimal white and cyan colour theme to provide a clean, consistent and easy-to-use interface across the homepage, login pages and dashboards.



>This project is developed as a collaborative college project to demonstrate the practical implementation of web development, database management, REST APIs and frontend-backend communication.
