"""What each request must contain."""

from typing import Annotated, Literal

from pydantic import BaseModel, Field

Words = Annotated[list[str], Field(min_length=1)]


class UploadedFile(BaseModel):
    path: Annotated[str, Field(min_length=1)]
    language: str = "text"
    content: str


class ScanRequest(BaseModel):
    repositoryId: str | None = None
    customName: Annotated[str, Field(min_length=1, max_length=120)] | None = None
    branch: Annotated[str, Field(max_length=60)] | None = None
    files: list[UploadedFile] | None = None


class CommandRequest(BaseModel):
    command: Annotated[str, Field(min_length=2, max_length=2000)]


class ConnectRequest(BaseModel):
    #: A repository or image, for services that need to know which one.
    name: Annotated[str, Field(max_length=300)] = ""


class DecisionRequest(BaseModel):
    decision: Literal["approved", "rejected"]
    note: Annotated[str, Field(max_length=400)] | None = None


class DraftRequest(BaseModel):
    description: Annotated[str, Field(min_length=10, max_length=1500)]


class EmployeeRequest(BaseModel):
    name: Annotated[str, Field(min_length=2, max_length=80)]
    designation: Annotated[str, Field(min_length=2, max_length=80)]
    department: Annotated[str, Field(min_length=2)]
    profile: Annotated[str, Field(min_length=5)]
    responsibilities: Words
    skills: Words
    tools: Words
    permissions: Words
    reportingTo: str = "EMP-12"
    schedule: str | None = None
    escalationRule: str | None = None
    instructions: str | None = None


class TaskRequest(BaseModel):
    task: Annotated[str, Field(min_length=3, max_length=280)]
    status: Literal["working", "collaborating", "online", "idle"] | None = None


class Turn(BaseModel):
    who: Literal["you", "agent"]
    text: Annotated[str, Field(max_length=1000)]


class CallRequest(BaseModel):
    employeeId: str
    turns: Annotated[list[Turn], Field(min_length=1, max_length=24)]


class SessionRequest(BaseModel):
    user_data: dict[str, object] = Field(default_factory=dict)
