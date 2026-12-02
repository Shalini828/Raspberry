from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class AuditLogCreate(BaseModel):
    action: str = Field(min_length=2, max_length=100)
    entity_type: str = Field(min_length=2, max_length=100)
    entity_id: int | None = Field(default=None, gt=0)
    description: str | None = None
    ip_address: str | None = Field(default=None, max_length=45)

    @field_validator("action", "entity_type")
    @classmethod
    def validate_text(cls, value: str) -> str:
        value = value.strip()

        if len(value) < 2:
            raise ValueError("This field must contain at least 2 characters")

        return value


class AuditLogResponse(BaseModel):
    audit_id: int
    user_id: int | None
    action: str
    entity_type: str
    entity_id: int | None
    description: str | None
    ip_address: str | None
    created_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)