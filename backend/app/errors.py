"""Single JSON error shape for the API: `{ "error": "<message>" }` (Contract 5)."""
from fastapi import Request
from fastapi.responses import JSONResponse


class APIError(Exception):
    """Raise for any JSON API error so it renders as the contract error shape."""

    def __init__(self, status_code: int, message: str) -> None:
        self.status_code = status_code
        self.message = message
        super().__init__(message)


async def api_error_handler(request: Request, exc: APIError) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content={"error": exc.message})
