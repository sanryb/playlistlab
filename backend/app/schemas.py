"""Modele danych (Pydantic) — walidacja wszystkiego, co przychodzi z przeglądarki.

Kształt planów i utworów odpowiada typom z frontendu (src/types.ts).
"""

import re
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

EMAIL_RE = re.compile(r"^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$")

Id = Annotated[str, Field(min_length=1, max_length=100)]
ShortText = Annotated[str, Field(max_length=500)]
LongText = Annotated[str, Field(max_length=10_000)]

MAX_TRACKS = 5_000
MAX_PLAYLISTS = 500


class Model(BaseModel):
    # Nieznane pola są pomijane — starsza wersja serwera nie zepsuje danych nowszego frontendu.
    model_config = ConfigDict(extra="ignore")


# ---------- Konta ----------


class Credentials(Model):
    email: Annotated[str, Field(max_length=254)]
    password: Annotated[str, Field(min_length=1, max_length=128)]

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        value = value.strip().lower()
        if not EMAIL_RE.match(value):
            raise ValueError("Podaj poprawny adres e-mail.")
        return value


class RegisterIn(Credentials):
    name: Annotated[str, Field(min_length=1, max_length=100)]
    password: Annotated[str, Field(min_length=8, max_length=128)]
    # Opcjonalnie: plany z przeglądarki, które mają trafić na nowe konto.
    library: "LibraryData | None" = None
    # Akceptacja regulaminu i zapoznanie się z polityką prywatności.
    accept_terms: Annotated[bool, Field(validate_default=True)] = False

    @field_validator("accept_terms")
    @classmethod
    def must_accept(cls, value: bool) -> bool:
        if not value:
            raise ValueError("Zaakceptuj regulamin, aby założyć konto.")
        return value

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Wpisz swoje imię.")
        return value


class PasswordChangeIn(Model):
    current_password: Annotated[str, Field(min_length=1, max_length=128)]
    new_password: Annotated[str, Field(min_length=8, max_length=128)]


class ResetRequestIn(Model):
    email: Annotated[str, Field(max_length=254)]

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        value = value.strip().lower()
        if not EMAIL_RE.match(value):
            raise ValueError("Podaj poprawny adres e-mail.")
        return value


class ResetConfirmIn(Model):
    token: Annotated[str, Field(min_length=1, max_length=200)]
    new_password: Annotated[str, Field(min_length=8, max_length=128)]


class AccountUpdateIn(Model):
    name: Annotated[str | None, Field(default=None, min_length=1, max_length=100)] = None
    email: Annotated[str | None, Field(default=None, max_length=254)] = None
    password: Annotated[str | None, Field(default=None, max_length=128)] = None

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("Wpisz swoje imię.")
        return value

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip().lower()
        if not EMAIL_RE.match(value):
            raise ValueError("Podaj poprawny adres e-mail.")
        return value


class AccountDeleteIn(Model):
    password: Annotated[str, Field(min_length=1, max_length=128)]


class UserOut(Model):
    id: str
    email: str
    name: str
    created_at: str


# ---------- Biblioteka planów ----------


class EnergyProfile(Model):
    kind: Literal["rising", "steady", "wave"]
    start: float = Field(ge=0, le=100)
    peak: float = Field(ge=0, le=100)
    end: float = Field(ge=0, le=100)
    lockFirst: bool


class Track(Model):
    id: Id
    title: ShortText
    artist: ShortText = ""
    filename: ShortText = ""
    duration: float = Field(ge=0, le=86_400)
    bpm: float | None = Field(default=None, ge=0, le=1_000)
    manualBpm: float | None = Field(default=None, ge=0, le=1_000)
    energy: float | None = Field(default=None, ge=0, le=100)
    status: Literal["ready", "pending", "failed"] = "ready"
    size: int = Field(default=0, ge=0)
    demo: bool | None = None
    error: ShortText | None = None
    kind: Literal["song", "talk", "jingle", "ad", "break"] | None = None
    note: LongText | None = None
    key: Annotated[str, Field(max_length=20)] | None = None  # tonacja z analizy, np. "a-moll"
    tags: list[Annotated[str, Field(min_length=1, max_length=40)]] | None = Field(default=None, max_length=20)


class Playlist(Model):
    id: Id
    title: Annotated[str, Field(min_length=1, max_length=120)]
    description: LongText = ""
    trackIds: list[Id] = Field(default_factory=list, max_length=MAX_TRACKS)
    version: int = Field(default=1, ge=0)
    updated: Annotated[str, Field(max_length=40)] = ""
    profile: EnergyProfile
    mode: Literal["playlist", "radio"] | None = None
    startsAt: Annotated[str, Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")] | None = None
    targetSeconds: int | None = Field(default=None, ge=60, le=86_400)
    template: bool | None = None  # szablon planu (ukryty na liście planów)


class LibraryData(Model):
    tracks: list[Track] = Field(default_factory=list, max_length=MAX_TRACKS)
    playlists: list[Playlist] = Field(default_factory=list, max_length=MAX_PLAYLISTS)

    @model_validator(mode="after")
    def unique_ids(self) -> "LibraryData":
        if len({t.id for t in self.tracks}) != len(self.tracks):
            raise ValueError("Identyfikatory utworów muszą być unikalne.")
        if len({p.id for p in self.playlists}) != len(self.playlists):
            raise ValueError("Identyfikatory planów muszą być unikalne.")
        return self


class LibraryOut(LibraryData):
    revision: int


class LibraryIn(LibraryData):
    # Numer wersji, na której pracował frontend — chroni przed nadpisaniem zmian z innego urządzenia.
    revision: int = Field(ge=0)


class RevisionOut(Model):
    revision: int


# ---------- Analiza dźwięku ----------


class AnalysisStatus(Model):
    available: bool
    librosa_version: str | None


class AnalysisOut(Model):
    duration: float
    bpm: float
    energy: int
    key: str
    key_confidence: float
    analyzed_seconds: float


RegisterIn.model_rebuild()
