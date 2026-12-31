// 화면에서 쓸 부분들을 찾아 이름을 붙입니다
const form = document.getElementById('check-form');
const dateInput = document.getElementById('check-date');
const machineInput = document.getElementById('machine-name');
const memoInput = document.getElementById('memo');
const message = document.getElementById('message');
const submitButton = form.querySelector('button');
const listMessage = document.getElementById('list-message');
const list = document.getElementById('check-list');
const emptyText = document.getElementById('empty');
const countText = document.getElementById('count');

// Supabase에 있는 표 이름과, 한 번에 읽어 올 개수
const TABLE = 'machine_checks';
const MAX_ROWS = 50;

// 화면에 보여 줄 안내 글
const RETRY_TEXT = '잠시 뒤 다시 시도해 주세요';
const NO_KEY_TEXT = 'config.js에 주소와 키를 넣어 주세요';

// config.js에 주소와 키를 넣었는지 봅니다
function hasKeys() {
  return typeof SUPABASE_URL !== 'undefined' &&
    typeof SUPABASE_KEY !== 'undefined' &&
    !SUPABASE_URL.startsWith('여기에_') &&
    !SUPABASE_KEY.startsWith('여기에_');
}

// Supabase와 연결합니다. 한 번 연결하면 그것을 계속 씁니다
let db = null;
function getDb() {
  if (!db) {
    db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  }
  return db;
}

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

// 점검 하나를 목록 맨 아래에 추가합니다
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
    makeText('span', 'item-name', check.machine_name),
    makeText('span', 'item-status', check.status)
  );
  item.append(top, makeText('p', 'item-date', '점검 날짜 ' + check.check_date));

  // 메모는 적었을 때만 보여 줍니다
  if (check.memo) {
    item.append(makeText('p', 'item-memo', check.memo));
  }

  list.append(item);
}

// 표에서 최근 점검을 읽어 와 목록에 보여 줍니다
let loadNumber = 0;
async function loadList() {
  // 여러 번 읽을 때는 마지막에 읽은 것만 보여 주려고 번호를 붙입니다
  loadNumber += 1;
  const myNumber = loadNumber;

  // 주소와 키가 없으면 목록에는 안내를 띄우지 않고 콘솔에만 남깁니다
  // (화면 안내는 [등록]을 눌렀을 때 단추 위에 나옵니다)
  if (!hasKeys()) {
    console.warn(NO_KEY_TEXT);
    return;
  }

  listMessage.textContent = '불러오는 중입니다';
  try {
    // 늦게 등록한 것부터(최신순) 50개만 읽습니다
    const { data, error } = await getDb()
      .from(TABLE)
      .select('check_date, machine_name, status, memo')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(MAX_ROWS);
    if (error) throw error;
    if (myNumber !== loadNumber) return;

    list.replaceChildren();
    data.forEach(addToList);
    listMessage.textContent = '';
    emptyText.hidden = data.length > 0;
    // 50개가 꽉 차면 더 있을 수 있어서 '최근'을 붙입니다
    countText.textContent = (data.length === MAX_ROWS ? '최근 ' : '') + data.length + '건';
  } catch (error) {
    console.error('목록 읽기 실패:', error);
    if (myNumber === loadNumber) listMessage.textContent = RETRY_TEXT;
  }
}

// [등록]을 눌렀을 때 하는 일
form.addEventListener('submit', async function (event) {
  // 페이지가 새로고침되는 것을 막습니다
  event.preventDefault();

  // 왼쪽 이름은 Supabase 표의 열 이름과 같아야 합니다
  // trim은 앞뒤 빈칸을 지웁니다
  const check = {
    check_date: dateInput.value,
    machine_name: machineInput.value.trim(),
    status: form.elements.status.value,
    memo: memoInput.value.trim()
  };

  // 꼭 필요한 칸이 비어 있으면 안내하고 멈춥니다
  if (!check.check_date) {
    message.textContent = '점검 날짜를 골라 주세요.';
    dateInput.focus();
    return;
  }
  if (!check.machine_name) {
    message.textContent = '설비 이름을 적어 주세요.';
    machineInput.focus();
    return;
  }
  if (!hasKeys()) {
    message.textContent = NO_KEY_TEXT;
    return;
  }

  // 저장하는 동안 두 번 눌리지 않게 단추를 잠급니다
  message.textContent = '';
  submitButton.disabled = true;
  try {
    const { error } = await getDb().from(TABLE).insert(check);
    if (error) throw error;
  } catch (error) {
    // 실패하면 적은 내용을 그대로 두고 안내합니다
    console.error('저장 실패:', error);
    message.textContent = RETRY_TEXT;
    return;
  } finally {
    submitButton.disabled = false;
  }

  // 다음 점검을 적을 수 있게 칸을 비웁니다
  form.reset();
  dateInput.value = getToday();

  // 방금 저장한 것까지 목록을 다시 읽어 옵니다
  loadList();
});

// 페이지를 열면 점검 날짜에 오늘을 미리 넣어 둡니다
dateInput.value = getToday();

// 페이지를 열면 저장된 점검을 불러옵니다
loadList();
