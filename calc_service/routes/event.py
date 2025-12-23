from fastapi import APIRouter, HTTPException, Depends, UploadFile, File
from sqlmodel import Session, select
from models.models import Expression, ExpressionData, ResultData
from database.connection import get_session
import easyocr
import re # 정규표현식

router = APIRouter(tags=["Events"])

image_recognizer = easyocr.Reader(['en'], gpu=False) # cpu 만 사용


# post 처리
@router.post("/eval/", response_model=ResultData)
async def eval_expression(rq: ExpressionData, session: Session = Depends(get_session)):
    expression = rq.expr

    # expression 유효성 검증 로직 필요
    # 빈 문자열 경우는 프론트에서 처리함
    if not re.match(r"^[\s0-9+\-*/().]+$",expression):
        raise HTTPException(
            status_code=400,
            detail=f"Invalid Expression (Invalid Character Included)\n"
        )

    # expression 으로 결과 도출 로직 필요
    try:
        # val = 6 # 임시 결과로 대체
        val = eval(expression)

        db_expr = f"{expression}"
        db_data = Expression(expr=db_expr)  # db 객체 생성

        # session 추가와 커밋
        session.add(db_data)
        session.commit()
        session.refresh(db_data)

        return ResultData(result=str(val))
    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail="Invalid Expression\n"
        )


# 빈칸 + R 일때 전체 조회
@router.get("/mem/all")
async def get_all_expr(session: Session = Depends(get_session)):
    data = session.exec(select(Expression)).all()
    return data


# id 로 조회 하고 output1에 출력
@router.get("/mem/{id}")
async def get_expr(id:int, session: Session = Depends(get_session)):
    data = session.get(Expression, id)

    if data is None:
        raise HTTPException(
            status_code=404,
            detail=f"No Such Expression: {id}\n"
        )

    return {"expr": data.expr}


# 맨 뒤 삭제
@router.delete("/mem/delete/latest")
async def delete_expr_latest(session: Session = Depends(get_session)):
    # limit(1) : 맨 위 데이터 1개 first() : 첫 번째 데이터 행 반환
    data = session.exec(select(Expression).order_by(Expression.id.desc()).limit(1)).first()

    if not data:
        raise HTTPException(
            status_code=404,
            detail=f"No Expression in Database"
        )
    _id = data.id
    session.delete(data)
    session.commit()
    return {"message": f"ID {_id} Deleted Successfully"}


# 전체 삭제
@router.delete("/mem/delete")
async def delete_expr_all(session: Session = Depends(get_session)):
    statement = select(Expression)
    events =session.exec(statement).all()

    if not events:
        raise HTTPException(
            status_code=404,
            detail="No Expression to delete"
        )

    for event in events:
        session.delete(event)

    session.commit()
    return {"message" : "All Expressions deleted successfully"}


# id 로 삭제
@router.delete("/mem/delete/{id}")
async def delete_expr_by_id(id:int, session: Session = Depends(get_session)):
    data = session.get(Expression, id)
    if not data:
        raise HTTPException(
            status_code=404,
            detail=f"No Such ID: {id}"
        )

    session.delete(data)
    statement = select(Expression).where(Expression.id>id).order_by(Expression.id.asc())
    upperData = session.exec(statement).all() # 삭제 데이터 뒤의 데이터들

    # 데이터 삭제 후 id 1칸 당기기
    for i in upperData:
        i.id -= 1
        session.add(i)

    session.commit()
    return {"message" : f"ID {id} Deleted Successfully"}


@router.post("/uploads")
async def get_image(img: UploadFile = File()):
    if img.content_type not in ["image/jpeg", "image/png", "image/gif"]:
        raise HTTPException(
            status_code=404,
            detail="JPEG, PNG, GIF please\n"
        )

    try:
        image_bytes = await img.read() # byte 로 이미지 읽기
        text = image_recognizer.readtext(image_bytes, detail=0) # detail=0 : 텍스트만 리스트로 반환
        image_expression = "".join(text) # 리스트 타입의 text 를 하나의 string 으로 합침
        image_expression_trim = image_expression.replace(" ","") # 공백 제거

        return {"expression": image_expression_trim}
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"image recognition failed\n"
        )
