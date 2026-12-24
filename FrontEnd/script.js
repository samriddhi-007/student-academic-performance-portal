const API_BASE_URL = "http://127.0.0.1:8000";

async function teacherLogin(event) {
    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("teacherPassword").value;

    if (!email || !password) {
        alert("Please enter both Email ID and Password.");
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/auth/teacher-login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                email: email,
                password: password,
            }),
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            alert(errorData.detail || "Invalid login credentials.");
            return;
        }

        const teacher = await response.json();

        sessionStorage.setItem(
            "loggedInTeacher",
            JSON.stringify({
                teacher_id: teacher.teacher_id,
                name: teacher.name,
                branch: teacher.branch,
            })
        );

        window.location.href = "dashboard.html";
    } catch (error) {
        console.error("Login error:", error);
        alert("Unable to connect to the backend. Check that Uvicorn is running.");
    }
}

function logoutTeacher() {
    sessionStorage.removeItem("loggedInTeacher");
    window.location.href = "Teacher-login.html";
}

async function updateSubjects() {
    const semesterValue = document.getElementById("semester").value;
    const subjectSelect = document.getElementById("subject");
    const teacherRaw = sessionStorage.getItem("loggedInTeacher");

    subjectSelect.innerHTML = '<option value="">Select Subject</option>';

    if (semesterValue === "" || !teacherRaw) {
        return;
    }

    const teacher = JSON.parse(teacherRaw);

    try {
        const response = await fetch(
            `${API_BASE_URL}/teacher/${teacher.teacher_id}/subjects?semester=${encodeURIComponent(semesterValue)}`
        );

        if (!response.ok) {
            throw new Error(`Failed to fetch subjects (status ${response.status})`);
        }

        const subjects = await response.json();

        for (let i = 0; i < subjects.length; i++) {
            const subjectName = typeof subjects[i] === "string" ? subjects[i] : subjects[i].subject_name;
            const option = document.createElement("option");
            option.value = subjectName;
            option.textContent = subjectName;
            subjectSelect.appendChild(option);
        }
    } catch (error) {
        console.error("Error loading subjects for semester:", error);
        alert("Could not load your subjects for this semester.");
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
                <input id="marks-${student.student_id}" type="number" min="0" max="40" step="1" required>
            </td>
            <td>
                <button type="button" class="update" onclick="updateRowMarks(${student.student_id}, 'marks-${student.student_id}')">
                    Update
                </button>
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
        let value = marks[i].value.trim();

        if (value === "") {
            continue;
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
    if (!validateMarks()) {
        return;
    }

    const subject = document.getElementById("subject").value;
    const assessmentName = document.getElementById("assessment").value;
    const totalMarks = 40.0;
    const rows = document.querySelectorAll("#studentList tbody tr");

    let newlyPublishedCount = 0;
    let alreadyPublishedCount = 0;

    try {
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            const studentId = Number(row.dataset.studentId);
            const input = row.querySelector("input[type='number']");
            const rawValue = input.value.trim();
            if (rawValue === "") {
                continue;
            }

            const marksObtained = Number(rawValue);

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

            if (response.status === 409) {
                alreadyPublishedCount++;
                continue;
            }

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(
                    errorData.detail || `Failed for student ID ${studentId} (status ${response.status})`
                );
            }

            newlyPublishedCount++;
        }

        const publish = document.getElementById("publish");
        if (publish && newlyPublishedCount > 0) {
            publish.disabled = true;
        }

        if (newlyPublishedCount > 0 && alreadyPublishedCount > 0) {
            alert(
                `Published marks for ${newlyPublishedCount} new student(s). ${alreadyPublishedCount} student(s) already had marks published.`
            );
        } else if (newlyPublishedCount > 0) {
            alert("Marks published and saved to PostgreSQL!");
        } else {
            alert("Marks were already published for all listed students. Use Update to change existing marks.");
        }
    } catch (error) {
        console.error("Error publishing marks:", error);
        alert(`Could not publish marks: ${error.message}`);
    }
}
async function studentLogin(event) {
    event.preventDefault();

    const rollNo = document.getElementById("rollNumber").value.trim();
    const password = document.getElementById("studentPassword").value;

    if (!rollNo || !password) {
        alert("Please enter both Roll Number and Password.");
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/auth/student-login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                roll_no: rollNo,
                password: password,
            }),
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            alert(errorData.detail || "Invalid roll number or password.");
            return;
        }

        const student = await response.json();

        sessionStorage.setItem(
            "loggedInStudent",
            JSON.stringify({
                student_id: student.student_id,
                roll_no: student.roll_no,
                name: student.name,
                branch: student.branch,
                semester: student.semester,
                section: student.section,
            })
        );

            await getMarks(student);
    } catch (error) {
        console.error("Student login error:", error);
        alert("Unable to connect to the backend. Check that Uvicorn is running.");
    }
}

async function getMarks() {
    let roll = document.getElementById("rollNumber").value.trim();

    document.getElementById("studentDetails").hidden = true;
    document.getElementById("marksReport").hidden = true;

    if (roll === "") {
        alert("Please enter your roll number.");
        return;
    }

    try {
        let response = await fetch(
            `${API_BASE_URL}/student/marks/${encodeURIComponent(roll)}`
        );

        if (response.status === 404) {
            alert("Student not found.");
            return;
        }

        if (!response.ok) {
            alert("Unable to retrieve marks.");
            return;
        }

        let data = await response.json();

        displayStudent(data);
        displayMarks(data.marks);

    } catch (error) {
        alert("Unable to connect to the backend.");
        console.log(error);
    }
}

// Display student details
function displayStudent(data) {
    document.getElementById("studentName").textContent = data.name;
    document.getElementById("studentRoll").textContent = data.roll_no;
    document.getElementById("branch").textContent = data.branch;
    document.getElementById("semester").textContent = data.semester;
    document.getElementById("section").textContent = data.section ?? "-";

    document.getElementById("studentDetails").hidden = false;
}

// Display marks in table
function displayMarks(marks) {
    let table = document.getElementById("marksTable");
    table.innerHTML = "";

    if (marks.length === 0) {
        table.innerHTML = '<tr><td colspan="4">No marks available</td></tr>';
    }

    marks.forEach(function (mark) {
        let row = table.insertRow();

        row.insertCell().textContent = mark.subject;
        row.insertCell().textContent = mark.assessment_name;
        row.insertCell().textContent = mark.marks_obtained;
        row.insertCell().textContent = mark.total_marks;
    });

    document.getElementById("marksReport").hidden = false;
}

async function updateRowMarks(studentId, inputId) {
    const subject = document.getElementById("subject").value;
    const assessmentName = document.getElementById("assessment").value;
    const inputEl = document.getElementById(inputId);

    if (!subject || !assessmentName) {
        alert("Please select both subject and assessment first.");
        return;
    }

    if (!inputEl) {
        alert("Marks input field not found.");
        return;
    }

    const value = inputEl.value;
    const parsedMarks = Number(value);

    if (
        value === "" ||
        Number.isNaN(parsedMarks) ||
        parsedMarks < 0 ||
        parsedMarks > 40 ||
        !Number.isInteger(parsedMarks)
    ) {
        alert("Marks must be whole numbers between 0 and 40.");
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/marks`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                student_id: Number(studentId),
                subject: subject,
                assessment_name: assessmentName,
                marks_obtained: parsedMarks,
                total_marks: 40.0,
            }),
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            alert(errorData.detail || "No existing marks found to update.");
            return;
        }

        alert("Marks updated!");
    } catch (error) {
        console.error("Update error:", error);
        alert("Unable to connect to the backend. Check that Uvicorn is running.");
    }
}
