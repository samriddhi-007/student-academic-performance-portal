const API_BASE_URL = "http://127.0.0.1:8000";

function updateSubjects() {
    let semesterValue = document.getElementById("semester").value;
    let subject = document.getElementById("subject");

    subject.innerHTML = '<option value="">Select Subject</option>';

    let subjects = [];
    let semesterNum = Number(semesterValue);

    if (semesterNum === 1 || semesterNum === 2) {
        subjects = ["Subject Physics", "Subject Chemistry", "Subject Python"];
    } else if (semesterNum === 3 || semesterNum === 4) {
        subjects = ["Subject D", "Subject E", "Subject F"];
    } else if (semesterNum === 5 || semesterNum === 6) {
        subjects = ["Subject G", "Subject H", "Subject I"];
    } else if (semesterNum === 7 || semesterNum === 8) {
        subjects = ["Subject J", "Subject K", "Subject L"];
    }

    for (let i = 0; i < subjects.length; i++) {
        let option = document.createElement("option");
        option.text = subjects[i];
        option.value = subjects[i];
        subject.add(option);
    }
}

let isPublished = false;

async function showStudents() {
    let semesterInput = document.getElementById("semester").value;
    let department = document.getElementById("department").value;
    let section = document.getElementById("section").value;
    let subject = document.getElementById("subject").value;
    let assessment = document.getElementById("assessment").value;

    if (
        semesterInput === "" ||
        department === "" ||
        section === "" ||
        subject === "" ||
        assessment === ""
    ) {
        alert("Please select all class details first.");
        return;
    }

    let selectedSemester = Number(semesterInput);

    try {
        const response = await fetch(`${API_BASE_URL}/teacher/students`);
        if (!response.ok) {
            throw new Error(`Server responded with status ${response.status}`);
        }

        const dbStudents = await response.json();

        const filteredStudents = dbStudents.filter(function (student) {
            const matchesBranch = student.branch.toLowerCase() === department.toLowerCase();
            const matchesSemester = student.semester === selectedSemester;
            const matchesSection =
                !student.section || student.section.toLowerCase() === section.toLowerCase();
            return matchesBranch && matchesSemester && matchesSection;
        });

        if (filteredStudents.length === 0) {
            alert("No students found in PostgreSQL for this semester and department.");
            document.getElementById("studentList").style.display = "none";
            return;
        }
        isPublished = false;

        document.querySelectorAll("#studentList button").forEach(function (button) {
        button.disabled = false;
});
        displayStudents(filteredStudents);
        document.getElementById("studentList").style.display = "block";
    } catch (error) {
        console.error("Failed to fetch students:", error);
        alert("Could not load students from the backend. Check that Uvicorn is running.");
    }
}

function displayStudents(filteredStudents) {
    let tableBody = document.querySelector("#studentList tbody");
    tableBody.innerHTML = "";

    for (let i = 0; i < filteredStudents.length; i++) {
        let student = filteredStudents[i];
        let row = document.createElement("tr");

        row.dataset.studentId = student.student_id;

        row.innerHTML = `
            <td>${student.roll_no}</td>
            <td>${student.name}</td>
            <td>
                <input type="number" min="0" max="40" step="1" required>
            </td>
        `;

        tableBody.appendChild(row);
    }
}

function validateMarks() {
    let marks = document.querySelectorAll(
        "#studentList input[type='number']"
    );

    for (let i = 0; i < marks.length; i++) {
        let value = marks[i].value;

        if (value === "") {
            alert("Please enter marks for every student.");
            return false;
        }

        if (
            Number(value) < 0 ||
            Number(value) > 40 ||
            !Number.isInteger(Number(value))
        ) {
            alert("Marks must be whole numbers between 0 and 40.");
            return false;
        }
    }

    return true;
}

async function publishMarks() {
    if (isPublished) {
        return;
    }

    if (!validateMarks()) {
        return;
    }

    const subject = document.getElementById("subject").value;
    const assessmentName = document.getElementById("assessment").value;
    const totalMarks = 40.0; 
    const rows = document.querySelectorAll("#studentList tbody tr");

    try {
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            const studentId = Number(row.dataset.studentId);
            const input = row.querySelector("input[type='number']");
            const marksObtained = Number(input.value);

            const response = await fetch(`${API_BASE_URL}/teacher/submit-marks`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    student_id: studentId,
                    subject: subject,
                    assessment_name: assessmentName,
                    marks_obtained: marksObtained,
                    total_marks: totalMarks,
                }),
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(
                    errorData.detail || `Failed for student ID ${studentId} (status ${response.status})`
                );
            }
        }

        isPublished = true;

        let marksInputs = document.querySelectorAll("#studentList input[type='number']");
        for (let i = 0; i < marksInputs.length; i++) {
            marksInputs[i].disabled = true;
        }

        document.querySelectorAll("#studentList button").forEach(function (button) {
            button.disabled = true;
        });

        alert("Marks published and saved to PostgreSQL!");
    } catch (error) {
        console.error("Error publishing marks:", error);
        alert(`Could not publish marks: ${error.message}`);
    }
}