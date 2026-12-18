from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

SchoolType = Literal["HIGH", "JUNIOR"]
HighSchoolTier = Literal["DEMONSTRATION", "REGULAR"]


class SchoolCreate(BaseModel):
    code: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=128)
    school_type: SchoolType
    high_school_tier: HighSchoolTier | None = None
    unified_batch: Literal[3, 4] | None = None
    campus: str | None = Field(default=None, max_length=64)

    @model_validator(mode="after")
    def validate_school_type_fields(self) -> "SchoolCreate":
        if self.school_type == "HIGH":
            if self.unified_batch is None:
                raise ValueError("高中必须指定统招接收批次 unified_batch (3 或 4)")
            if self.high_school_tier is None:
                self.high_school_tier = "DEMONSTRATION" if self.unified_batch == 3 else "REGULAR"
        else:
            if self.unified_batch is not None:
                raise ValueError("初中不应设置 unified_batch")
            self.high_school_tier = None
        return self


class SchoolUpdate(BaseModel):
    code: str | None = Field(default=None, min_length=1, max_length=64)
    name: str | None = Field(default=None, min_length=1, max_length=128)
    school_type: SchoolType | None = None
    high_school_tier: HighSchoolTier | None = None
    unified_batch: Literal[3, 4] | None = None
    campus: str | None = Field(default=None, max_length=64)


class SchoolOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    school_type: SchoolType
    high_school_tier: str | None
    unified_batch: int | None
    campus: str | None
    created_at: datetime
    updated_at: datetime
