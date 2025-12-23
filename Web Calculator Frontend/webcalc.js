document.addEventListener('DOMContentLoaded', () => {
    const output1 = document.getElementById('output1');
    const output2 = document.getElementById('output2');
    const ac = document.getElementById('ac')
    const r = document.getElementById('r');
    const back = document.getElementById('back');
    const equal = document.getElementById('equal');
    const keypad= document.getElementById('keypad')
    const upload = document.getElementById('upload');

    const imageFileInput = document.getElementById('imageFileInput');

    const control = ['ac','r','back','equal','upload'];
    const BASE_URL = 'http://127.0.0.1:8000/';

    // output1 에 수식 작성
    function writeExpression(val) {
        output1.value += val;
    }

    keypad.addEventListener('click', (event) => {
        const target = event.target;
        const buttonId = event.target.id;

        if (target.tagName !== 'BUTTON' || control.includes(buttonId)) return;

        writeExpression(target.textContent.trim()); //공백 제거

    });

    // ac 버튼 클릭 : output1 내용 삭제
    ac.addEventListener('click',() => {
        output1.value='';
    });

    back.addEventListener('click',() => {
        let cur = output1.value;
        output1.value = cur.slice(0,-1); // 마지막 입력 문자 삭제
    });

    // 엔드포인트 eval 로 시작
    equal.addEventListener('click', async () => {
        const ex = output1.value; // 수식
        if (!ex) {
            //console.log("Expression is empty");
            if (output2.value) {
                output2.value += '\nExpression is empty!'
            } else output2.value += 'Expression is empty!'
            return;
        }


        try {
            const response =  await fetch(BASE_URL+"eval/", {
                method: 'POST',
                headers: {
                    'Content-Type' : 'application/json',
                },
                body: JSON.stringify({expr : ex}),
            });

            const data = await response.json();

            // 응답 성공 하면
            if (response.ok) {
                const result =  data.result; // Result 의 result : str

                const newEx = `${ex}=${result}`;
                if (output2.value) {
                    output2.value += `\n${newEx}`;
                } else output2.value = newEx;

                output1.value = '';
                output2.value +="\n";

            } else if (response.status === 400){
                if (output2.value) {
                    output2.value += `\nInvalid Expression\n`;
                } else output2.value = `Invalid Expression\n`;
                output1.value=''
            }
        } catch (error) {
            const error2 = `Network Error with Backend service\n`;
            if (output2.value) {
                output2.value += `\n${error2}`;
            } else output2.value = error2;
            output1.value=''
        }
    });

    //엔드포인트 mem 으로 시작
    r.addEventListener('click',async () => {
       const response = output1.value.trim();
       output1.value='';

       //비어있으면 db 전체 데이터 output2에 출력
       if (!response) {
           const result = await fetch(BASE_URL + "mem/all");
           if (result.ok) {
               const data = await result.json();

               message = "";

               if (data.length === 0) message += "No Expressions to Recall\n";
               else {
                   message += "Memory : \n";
                   data.forEach(i => {
                       message += `[${i.id}] ${i.expr}\n`;
                   });
               }
               output2.value += message;
           }
       }
       // -- 인 경우 최신 데이터 삭제
       else if (response === "--") {
           const result = await fetch(BASE_URL + "mem/delete/latest", {method:'DELETE'});

           if (result.ok) {
               const data = await result.json();
               output2.value += `${data.message}\n`;
           }
       }
       // -* 의 경우 모든 데이터 삭제
       else if (response === "-*") {
           const result = await fetch(BASE_URL + "mem/delete", {method:'DELETE'});

           if (result.ok) {
               const data = await result.json();
               output2.value += `${data.message}\n`;
           }
       }
       // ID로 삭제 : -3 같이 - 와 숫자로 이루어졌을때
       else if (response.startsWith('-') && response.length > 1) {
           // -로 시작하면서 길이 2 이상일때
           // -- 와 -* 의 경우는 위에서 먼저 걸러짐
           // 첫 - 뒤의 문자열만 추출하고 그것들이 숫자가 아니면 전부 reject
           const _response = response.substring(1); //맨 앞 - 제거
           const number = parseInt(_response);

           if (isNaN(number) || number < 1) {
               // response 가 -0 인 경우도 예외 처리
               // -0.1 도 처리 가능 : 애초에 parseInt 에서 0.1 같은건 걸리나?
               output2.value += '\nid로 삭제하려면 - 뒤에 숫자만 올 수 있습니다 ex) -3\n';
               return;
           }

           const result = await fetch(BASE_URL+"mem/delete/" + number, {method:'DELETE'} );
           const data = await result.json();

           if(result.ok) {
               output2.value += `${data.message}\n`;
           } else {
               output2.value += `\n${data.detail}\n`;
           }
       }
       // ID 조회 : 숫자로만 이루어졌을때
       else {
           const number = parseInt(response) // int 로 변환 먼저 하고 판단

           if (isNaN(number) || number < 1) { //나머지 경우의 표현식은 에러처리
               output2.value += "\nThis is Invalid Expression\n";
               return;
           }

           const result = await fetch(BASE_URL+ "mem/" + number);

           const data = await result.json();
           if (result.ok) {

               output1.value = data.expr;
           } else {
               output2.value += data.detail;
           }
       }

    });

    upload.addEventListener('click',() => {
        imageFileInput.click();
    });

    imageFileInput.addEventListener('change', async (event) => {
        const f = event.target.files[0];

        if (f) {

            // 이미지 인식 하고 expression 을 output1 에 넣는 작업 필요

            /*const message =`선택 파일 : ${f.name}`;
            if (output2.value) output2.value += `\n${message}\n`;
            else output2.value = message+'\n';*/

            const formData = new FormData(); //파일 담기
            formData.append("img",f);

            const result = await fetch(BASE_URL+"uploads",{method:'POST', body:formData,});

            const data = await result.json();

            if (result.ok) {
                output1.value = data.expression;
            }
        }
    })

    // enter 누르는 이벤트도 equal 처럼
    document.addEventListener('keydown', (event) => {
        const key = event.key;

        if (key === 'Enter') {
            event.preventDefault();
            equal.click();
        }
    })


})