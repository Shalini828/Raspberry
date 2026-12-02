from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field, field_validator


class NotificationCreate(BaseModel):
    user_id: int = Field(gt=0)
    notification_type: str = Field(min_length=2, max_length=50)
    title: str = Field(min_length=2, max_length=200)
    message: str = Field(min_length=1)
    related_entity_type: str | None = Field(default=None, max_length=100)
    related_entity_id: int | None = Field(default=None, gt=0)

    @field_validator("notification_type", "title")
    @classmethod
    def validate_text(cls, value: str) -> str:
        value = value.strip()

        if len(value) < 2:
            raise ValueError("This field must contain at least 2 characters")

        return value


class NotificationReadUpdate(BaseModel):
    is_read: bool = True


class NotificationResponse(BaseModel):
    notification_id: int
    user_id: int
    notification_type: str
    title: str
    message: str
    related_entity_type: str | None
    related_entity_id: int | None
    is_read: bool
    created_at: datetime | None = None
    read_at: datetime | None

    model_config = ConfigDict(from_attributes=True)