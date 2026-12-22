
const API_URL = "http://127.0.0.1:8000";

// Fetch student data from backend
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
            `${API_URL}/student/marks/${encodeURIComponent(roll)}`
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


