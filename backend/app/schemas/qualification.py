from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator


class QualificationCreate(BaseModel):
    year: int = Field(default=2026, ge=2000, le=2100)
    candidate_id: int = Field(gt=0)
    school_id: int = Field(gt=0)
    qualified: bool = True
    assess_rank: int | None = Field(default=None, ge=1)

    @model_validator(mode="after")
    def validate_rank(self) -> "QualificationCreate":
        if self.qualified and self.assess_rank is None:
            raise ValueError("通过自主招生资格时必须提供校内考核排名 assess_rank")
        return self


class QualificationUpdate(BaseModel):
    qualified: bool | None = None
    assess_rank: int | None = Field(default=None, ge=1)


class QualificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    year: int
    candidate_id: int
    candidate_exam_no: str | None = None
    candidate_name: str | None = None
    school_id: int
    school_name: str | None = None
    qualified: bool
    assess_rank: int | None
    created_at: datetime
    updated_at: datetime
