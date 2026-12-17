const states=[
  {
    "admin": {
      "body": "가로 1,200픽셀, 세로 630픽셀인 모눈종이에 빨간 점을 하나 찍었다. 서버를 껐다 켜고 이 문장과 그림을 다시 찾기로 했다.",
      "excerpt": "EmDash에 글과 그림을 저장한 뒤 서버를 다시 켜 보는 실험."
    },
    "html": {
      "body": "가로 1,200픽셀, 세로 630픽셀인 모눈종이에 빨간 점을 하나 찍었다. 서버를 껐다 켜고 이 문장과 그림을 다시 찾기로 했다."
    },
    "db": {
      "status": "published",
      "version": 2,
      "live": "01MA201JHRA5EN80HDF131RRSE",
      "draft": null
    },
    "rss": {
      "description": "EmDash에 글과 그림을 저장한 뒤 서버를 다시 켜 보는 실험."
    }
  },
  {
    "admin": {
      "body": "가로 1,201픽셀, 세로 630픽셀인 모눈종이에 빨간 점을 하나 찍었다. 서버를 껐다 켜고 이 문장과 그림을 다시 찾기로 했다.",
      "excerpt": "EmDash에 글과 그림을 저장한 뒤 서버를 다시 켜 보는 실험."
    },
    "html": {
      "body": "가로 1,200픽셀, 세로 630픽셀인 모눈종이에 빨간 점을 하나 찍었다. 서버를 껐다 켜고 이 문장과 그림을 다시 찾기로 했다."
    },
    "db": {
      "status": "published",
      "version": 3,
      "live": "01MA201JHRA5EN80HDF131RRSE",
      "draft": "01MA20XV29R2N7KKR28JMP8K88"
    },
    "rss": {
      "description": "EmDash에 글과 그림을 저장한 뒤 서버를 다시 켜 보는 실험."
    }
  },
  {
    "admin": {
      "body": "가로 1,201픽셀, 세로 630픽셀인 모눈종이에 빨간 점을 하나 찍었다. 서버를 껐다 켜고 이 문장과 그림을 다시 찾기로 했다.",
      "excerpt": "EmDash에 글과 그림을 저장한 뒤 서버를 다시 켜 보는 실험."
    },
    "html": {
      "body": "가로 1,201픽셀, 세로 630픽셀인 모눈종이에 빨간 점을 하나 찍었다. 서버를 껐다 켜고 이 문장과 그림을 다시 찾기로 했다."
    },
    "db": {
      "status": "published",
      "version": 4,
      "live": "01MA20XV29R2N7KKR28JMP8K88",
      "draft": null
    },
    "rss": {
      "description": "EmDash에 글과 그림을 저장한 뒤 서버를 다시 켜 보는 실험."
    }
  },
  {
    "admin": {
      "body": "가로 1,201픽셀, 세로 630픽셀인 모눈종이에 빨간 점을 하나 찍었다. 서버를 껐다 켜고 이 문장과 그림을 다시 찾기로 했다.",
      "excerpt": "본문은 1,201픽셀, 원본 그림은 1,200픽셀이다."
    },
    "html": {
      "body": "가로 1,201픽셀, 세로 630픽셀인 모눈종이에 빨간 점을 하나 찍었다. 서버를 껐다 켜고 이 문장과 그림을 다시 찾기로 했다."
    },
    "db": {
      "status": "published",
      "version": 5,
      "live": "01MA20XV29R2N7KKR28JMP8K88",
      "draft": "01MA20YDDV4Y126Z1VS4CJRG3D"
    },
    "rss": {
      "description": "EmDash에 글과 그림을 저장한 뒤 서버를 다시 켜 보는 실험."
    }
  },
  {
    "admin": {
      "body": "가로 1,201픽셀, 세로 630픽셀인 모눈종이에 빨간 점을 하나 찍었다. 서버를 껐다 켜고 이 문장과 그림을 다시 찾기로 했다.",
      "excerpt": "본문은 1,201픽셀, 원본 그림은 1,200픽셀이다."
    },
    "html": {
      "body": "가로 1,201픽셀, 세로 630픽셀인 모눈종이에 빨간 점을 하나 찍었다. 서버를 껐다 켜고 이 문장과 그림을 다시 찾기로 했다."
    },
    "db": {
      "status": "published",
      "version": 6,
      "live": "01MA20YDDV4Y126Z1VS4CJRG3D",
      "draft": null
    },
    "rss": {
      "description": "본문은 1,201픽셀, 원본 그림은 1,200픽셀이다."
    }
  }
],notes=["처음엔 편집기와 독자가 같은 공개본을 읽는다.", "고친 숫자는 수정본에만 있다. 편집기에는 1,201이 보이고 독자는 여전히 1,200을 읽는다.", "P8K88이 공개본으로 옮겨 갔다. 독자도 1,201을 본다. RSS 항목은 그대로다.", "이번엔 요약문만 고쳤다. 저장을 눌러도 독자와 RSS에는 예전 요약문이 남아 있다.", "발행 뒤 서버에서 새로 읽은 RSS에 요약문이 바뀌었다. 본문은 그대로다."],$=s=>document.querySelector(s),pop=$('dialog'),big=pop.querySelector('img')
let step=1
function show(i){
 step=i
 const x=states[i]
 document.querySelectorAll('[data-state]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.state===i)))
 for(const [k,t] of [['admin',x.admin.body],['reader',x.html.body]]){
  const el=$('#'+k),num=t.match(/1,20[01]/)[0]
  el.textContent=num.slice(0,-1)
  let e=document.createElement(num.endsWith("1")?"i":"span");e.textContent=num.slice(-1);el.append(e)
 }
 $('#version').textContent=x.db.status+' · 버전 '+x.db.version
 $('#live').textContent=x.db.live.slice(-5)
 $('#draft').textContent=x.db.draft?x.db.draft.slice(-5):"없음"
 $('#excerpt').textContent=x.admin.excerpt
 $('#rss').textContent=x.rss.description
 $('#note').textContent=notes[i]
}
function enlarge(im){
 big.src=im.src;big.alt=im.alt;pop.showModal();pop.scrollLeft=0;pop.scrollTop=0
}
document.querySelectorAll('[data-state]').forEach(b=>b.onclick=()=>show(+b.dataset.state))
document.querySelectorAll('[data-snap]').forEach(b=>b.onclick=()=>enlarge($('#img-'+step+'-'+b.dataset.snap)))
document.querySelectorAll('.enlarge').forEach(b=>b.onclick=()=>enlarge(b.querySelector("img")))
pop.onclick=e=>{if(e.target!==big)pop.close()}
show(1)
