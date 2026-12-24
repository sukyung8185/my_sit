// 화면에서 쓸 부분들을 찾아 이름을 붙입니다
const form = document.getElementById('check-form');
const dateInput = document.getElementById('check-date');
const machineInput = document.getElementById('machine-name');
const memoInput = document.getElementById('memo');
const message = document.getElementById('message');
const list = document.getElementById('check-list');
const emptyText = document.getElementById('empty');
const countText = document.getElementById('count');

// 오늘 날짜를 2026-01-31 같은 모양으로 만듭니다
function getToday() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return now.getFullYear() + '-' + month + '-' + day;
}

// 글자가 든 화면 조각을 하나 만듭니다
// textContent를 쓰면 입력한 내용이 항상 글자로만 보여서 안전합니다
function makeText(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

// 점검 하나를 목록 맨 위에 추가합니다
function addToList(check) {
  const item = document.createElement('li');
  item.className = 'item';

  // 상태가 이상이면 빨간색 모양을 입힙니다
  if (check.status === '이상') {
    item.classList.add('item-bad');
  }

  const top = document.createElement('div');
  top.className = 'item-top';
  top.append(
    makeText('span', 'item-name', check.machine),
    makeText('span', 'item-status', check.status)
  );
  item.append(top, makeText('p', 'item-date', '점검 날짜 ' + check.date));

  // 메모는 적었을 때만 보여 줍니다
  if (check.memo) {
    item.append(makeText('p', 'item-memo', check.memo));
  }

  // prepend는 맨 앞에 넣기라서 방금 등록한 것이 맨 위로 옵니다
  list.prepend(item);
  emptyText.hidden = true;
  countText.textContent = list.children.length + '건';
}

// [등록]을 눌렀을 때 하는 일
form.addEventListener('submit', function (event) {
  // 페이지가 새로고침되는 것을 막습니다
  event.preventDefault();

  // trim은 앞뒤 빈칸을 지웁니다
  const check = {
    date: dateInput.value,
    machine: machineInput.value.trim(),
    status: form.elements.status.value,
    memo: memoInput.value.trim()
  };

  // 꼭 필요한 칸이 비어 있으면 안내하고 멈춥니다
  if (!check.date) {
    message.textContent = '점검 날짜를 골라 주세요.';
    dateInput.focus();
    return;
  }
  if (!check.machine) {
    message.textContent = '설비 이름을 적어 주세요.';
    machineInput.focus();
    return;
  }

  addToList(check);

  // 다음 점검을 적을 수 있게 칸을 비웁니다
  message.textContent = '';
  form.reset();
  dateInput.value = getToday();
});

// 페이지를 열면 점검 날짜에 오늘을 미리 넣어 둡니다
dateInput.value = getToday();
