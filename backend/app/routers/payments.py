
from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Header,
    Request,
    status,
)
from sqlalchemy.orm import Session

from app.core.deps import get_current_student
from app.core.webhook_security import verify_payment_webhook_signature
from app.database.connection import get_db
from app.models.student import Student
from app.schemas.payment import (
    PaymentCreate,
    PaymentResponse,
    PaymentWebhookPayload,
)
from app.services.payment_service import (
    create_pending_payment,
    process_payment_webhook,
)


router = APIRouter(
    prefix="/payments",
    tags=["Payments"],
)


@router.post(
    "/",
    response_model=PaymentResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_payment(
    payment_data: PaymentCreate,
    db: Session = Depends(get_db),
    student: Student = Depends(get_current_student),
):
    try:
        from app.models.order import Order

        order = db.get(Order, payment_data.order_id)

        if order is None or order.student_id != student.student_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Order not found",
            )

        payment = create_pending_payment(
            db=db,
            order_id=payment_data.order_id,
            payment_method=payment_data.payment_method,
        )

        return payment

    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )


@router.post("/webhook")
async def payment_webhook(
    request: Request,
    signature: str | None = Header(
        default=None,
        alias="X-Webhook-Signature",
    ),
    db: Session = Depends(get_db),
):
    # Read the exact raw request body.
    raw_body = await request.body()

    # Verify signature before parsing the payload.
    if not verify_payment_webhook_signature(
        raw_body,
        signature or "",
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid webhook signature",
        )

    # Validate the webhook JSON.
    try:
        payload = PaymentWebhookPayload.model_validate_json(raw_body)

    except Exception:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid webhook payload",
        )

    # Process the verified event.
    try:
        return process_payment_webhook(
            db=db,
            payload=payload,
        )

    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )
