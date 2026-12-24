from fastapi import Depends, FastAPI, HTTPException, status, Query
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from fastapi.middleware.cors import CORSMiddleware

from database import Base, engine, get_db
from models import Mark, Student, Teacher, TeacherSubject

Base.metadata.create_all(bind=engine)

app = FastAPI(title="CT Marks Management System API")
origins = [
    "http://localhost:3000",
    "http://localhost:5173",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

class StudentCreate(BaseModel):
    roll_no: str = Field(..., min_length=1, max_length=50)
    name: str = Field(..., min_length=1, max_length=120)
    branch: str = Field(..., min_length=1, max_length=80)
    semester: int = Field(..., ge=1, le=12)
    section: str =Field(...,min_length=1, max_length=50)

class MarkItem(BaseModel):
    subject: str
    assessment_name: str
    marks_obtained: float
    total_marks: float


class StudentMarksResponse(BaseModel):
    student_id: int
    roll_no: str
    name: str
    branch: str
    semester: int
    section: str | None = None
    marks: list[MarkItem]


class StudentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    student_id: int
    roll_no: str
    name: str
    branch: str
    semester: int
    section: str


class MarkCreate(BaseModel):
    student_id: int = Field(..., gt=0)
    subject: str = Field(..., min_length=1, max_length=120)
    assessment_name: str = Field(..., min_length=1, max_length=80)
    marks_obtained: float = Field(..., ge=0)
    total_marks: float = Field(default=20.0, gt=0)


class MarkResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    student_id: int
    subject: str
    assessment_name: str
    marks_obtained: float
    total_marks: float


class StudentMarksSummaryResponse(BaseModel):
    student_id: int
    student_name: str
    roll_no: str
    total_subjects_found: int
    marks: list[MarkResponse]

class TeacherLoginRequest(BaseModel):
    email: str
    password: str


class TeacherLoginResponse(BaseModel):
    teacher_id: int
    email: str
    name: str
    branch: str


class TeacherSubjectResponse(BaseModel):
    id: int
    semester: int
    subject_name: str

class StudentLoginRequest(BaseModel):
    roll_no: str
    password: str


class StudentLoginResponse(BaseModel):
    student_id: int
    roll_no: str
    name: str
    branch: str
    semester: int
    section: str | None = None

class MarkUpdateRequest(BaseModel):
    student_id: int
    subject: str
    assessment_name: str
    marks_obtained: int = Field(..., ge=0, le=40)
    total_marks: float = 40.0


class MarkUpdateResponse(BaseModel):
    id: int
    student_id: int
    subject: str
    assessment_name: str
    marks_obtained: int
    total_marks: float

@app.put("/marks", response_model=MarkUpdateResponse)
def update_marks(payload: MarkUpdateRequest, db: Session = Depends(get_db)):
    clean_subject = payload.subject.strip()
    clean_assessment = payload.assessment_name.strip()

    mark_record = (
        db.query(Mark)
        .filter(
            Mark.student_id == payload.student_id,
            Mark.subject == clean_subject,
            Mark.assessment_name == clean_assessment,
        )
        .first()
    )

    if not mark_record:
        raise HTTPException(
            status_code=404,
            detail="Existing mark record not found for this student and assessment.",
        )

    mark_record.marks_obtained = payload.marks_obtained
    if hasattr(mark_record, "total_marks"):
        mark_record.total_marks = payload.total_marks

    db.commit()
    db.refresh(mark_record)

    return MarkUpdateResponse(
        id=mark_record.id,
        student_id=mark_record.student_id,
        subject=mark_record.subject,
        assessment_name=mark_record.assessment_name,
        marks_obtained=mark_record.marks_obtained,
        total_marks=getattr(mark_record, "total_marks", payload.total_marks),
    )

@app.post("/auth/student-login", response_model=StudentLoginResponse)
def student_login(credentials: StudentLoginRequest, db: Session = Depends(get_db)):
    clean_roll_no = credentials.roll_no.strip()
    student = db.query(Student).filter(Student.roll_no == clean_roll_no).first()

    if not student or student.password != credentials.password:
        raise HTTPException(status_code=401, detail="Invalid roll number or password")

    return StudentLoginResponse(
        student_id=student.student_id,
        roll_no=student.roll_no,
        name=student.name,
        branch=student.branch,
        semester=student.semester,
        section=student.section,
    )

@app.post("/auth/teacher-login", response_model=TeacherLoginResponse)
def teacher_login(credentials: TeacherLoginRequest, db: Session = Depends(get_db)):
    clean_email = credentials.email.strip().lower()
    teacher = db.query(Teacher).filter(Teacher.email == clean_email).first()

    if not teacher or teacher.password != credentials.password:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    return TeacherLoginResponse(
        teacher_id=teacher.teacher_id,
        email=teacher.email,
        name=teacher.name,
        branch=teacher.branch,
    )


@app.get("/teacher/{teacher_id}/subjects", response_model=list[TeacherSubjectResponse])
def get_teacher_subjects_by_semester(
    teacher_id: int,
    semester: int = Query(..., ge=1, le=8),
    db: Session = Depends(get_db),
):
    teacher = db.query(Teacher).filter(Teacher.teacher_id == teacher_id).first()
    if not teacher:
        raise HTTPException(status_code=404, detail="Teacher not found")

    assignments = (
        db.query(TeacherSubject)
        .filter(
            TeacherSubject.teacher_id == teacher_id,
            TeacherSubject.semester == semester,
        )
        .all()
    )

    return [
        TeacherSubjectResponse(
            id=item.id,
            semester=item.semester,
            subject_name=item.subject_name,
        )
        for item in assignments
    ]

@app.get("/")
def health_check():
    return {"status": "ok", "database": "postgresql", "service": "CT Marks Management System"}


@app.post("/teacher/students", response_model=StudentResponse, status_code=status.HTTP_201_CREATED)
def create_student(payload: StudentCreate, db: Session = Depends(get_db)):
    existing = db.execute(select(Student).where(Student.roll_no == payload.roll_no)).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A student with roll_no '{payload.roll_no}' already exists.",
        )

    student = Student(
        roll_no=payload.roll_no.strip(),
        name=payload.name.strip(),
        branch=payload.branch.strip(),
        section=payload.section.strip(),
        semester=payload.semester,
    )
    db.add(student)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Could not create student due to a database constraint conflict.",
        )
    db.refresh(student)
    return student

@app.get("/student/marks/{roll_no}", response_model=StudentMarksResponse)
def get_student_marks(roll_no: str, db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.roll_no == roll_no.strip()).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    student_marks = db.query(Mark).filter(Mark.student_id == student.student_id).all()

    return StudentMarksResponse(
        student_id=student.student_id,
        roll_no=student.roll_no,
        name=student.name,
        branch=student.branch,
        semester=student.semester,
        section=getattr(student, "section", None),
        marks=[
            MarkItem(
                subject=m.subject,
                assessment_name=m.assessment_name,
                marks_obtained=m.marks_obtained,
                total_marks=m.total_marks,
            )
            for m in student_marks
        ],
    )


@app.get("/teacher/students", response_model=list[StudentResponse])
def list_students(db: Session = Depends(get_db)):
    students = db.execute(select(Student).order_by(Student.student_id)).scalars().all()
    return students


@app.post("/teacher/submit-marks", response_model=MarkResponse, status_code=status.HTTP_201_CREATED)
def submit_marks(payload: MarkCreate, db: Session = Depends(get_db)):
    if payload.marks_obtained > payload.total_marks:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="marks_obtained cannot exceed total_marks.",
        )

    student = db.execute(select(Student).where(Student.student_id == payload.student_id)).scalar_one_or_none()
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student with student_id {payload.student_id} not found.",
        )

    mark = Mark(
        student_id=payload.student_id,
        subject=payload.subject.strip(),
        assessment_name=payload.assessment_name.strip(),
        marks_obtained=payload.marks_obtained,
        total_marks=payload.total_marks,
    )
    db.add(mark)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Marks for student_id {payload.student_id} in '{payload.subject}' "
                f"for '{payload.assessment_name}' already exist."
            ),
        )
    db.refresh(mark)
    return mark


@app.get("/student/marks/{student_id}", response_model=StudentMarksSummaryResponse)
def get_student_marks(student_id: int, db: Session = Depends(get_db)):
    student = db.execute(select(Student).where(Student.student_id == student_id)).scalar_one_or_none()
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student with student_id {student_id} not found.",
        )

    marks = (
        db.execute(
            select(Mark)
            .where(Mark.student_id == student_id)
            .order_by(Mark.subject, Mark.assessment_name)
        )
        .scalars()
        .all()
    )

    return StudentMarksSummaryResponse(
        student_id=student.student_id,
        student_name=student.name,
        roll_no=student.roll_no,
        total_subjects_found=len(marks),
        marks=marks,
    )
