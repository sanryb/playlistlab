"""Błędy logiki aplikacji, niezależne od frameworka HTTP."""


class ServiceError(Exception):
    """Błąd, który ma trafić do użytkownika z konkretnym kodem HTTP."""

    status = 400

    def __init__(self, message: str, status: int | None = None):
        super().__init__(message)
        self.message = message
        if status is not None:
            self.status = status


class Unauthorized(ServiceError):
    status = 401


class Conflict(ServiceError):
    status = 409


class TooManyRequests(ServiceError):
    status = 429
