from pydantic import BaseModel
from sqlmodel import Field, SQLModel
from typing import Optional, List


class ExpressionData(BaseModel):
    expr: str


class ResultData(BaseModel):
    result: str


class Expression(SQLModel, table=True):
    __tablename__ = "Expression"

    id: int = Field(default=None, primary_key=True)
    expr: str