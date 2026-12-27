/* ==========================================
   MY UNIVERSE
   PART 1 / 3
   기본 설정 및 사용자 관리
========================================== */

/* Supabase연결 */
const SUPABASE_URL = "https://hsjqocieiacgrjfsvfjw.supabase.co";
const SUPABASE_KEY = "sb_publishable_tHNy0X-FP03pwe7tnNqFZg_VnResV08";

const supabaseClient = window.supabase.createClient(
   SUPABASE_URL,
   SUPABASE_KEY
   );
/* ---------- 기본 HTML 요소 ---------- */

const view = document.getElementById("view");
const modal = document.getElementById("modal");
const form = document.getElementById("recordForm");
const financeFields = document.getElementById("financeFields");

/* ---------- 사용자 및 저장 설정 ---------- */

const USERS_KEY = "myUniverseUsers";

let STORAGE_KEY = "myUniverseData";

let currentUser = null;
let currentPage = "home";
let editingId = null;

let selectedDate = null;

function createEmptyData() {
    return {
        schedule: [],
        finance: [],
        inventory: [],
        hobbies: [],
        quickNote: ""
    };
}

let data = createEmptyData();

/* ---------- 카테고리 설정 ---------- */

const categories = {
    schedule: {
        title: "일정 관리",
        subtitle: "나의 일정과 해야 할 일",
        icon: "📅"
    },

    finance: {
        title: "가계부",
        subtitle: "수입과 지출을 관리하는 공간",
        icon: "💰"
    },

    inventory: {
        title: "물품 관리",
        subtitle: "내가 소유한 물건들",
        icon: "📦"
    },

    hobbies: {
        title: "취미 기록",
        subtitle: "영화, 책, 게임 기록",
        icon: "📚"
    }
};

/* ---------- 카테고리 목록 ---------- */

const recordCategories = {
    schedule: [
        "업무", "약속", "공부", "운동", "가족", "기타"
    ],

    finance: [
        "식비", "교통비", "쇼핑", "생활비", "월급", "용돈", "기타"
    ],

    inventory: [
        "전자제품", "의류", "생활용품", "식품", "취미용품", "기타"
    ],

    hobbies: [
        "영화", "드라마", "도서", "게임", "음악", "여행", "기타"
    ]
};

let customCategories = {
    schedule: [],
    finance: [],
    inventory: [],
    hobbies: []
};

function getCategories(page) {
    return [
        ...(recordCategories[page] || []),
        ...(customCategories[page] || [])
    ];
}

function saveCustomCategories() {
    if (!currentUser) return;

    localStorage.setItem(
        "myUniverseCategories_" + currentUser.id,
        JSON.stringify(customCategories)
    );
}

function loadCustomCategories() {
    if (!currentUser) return;

    try {
        const saved = localStorage.getItem(
            "myUniverseCategories_" + currentUser.id
        );

        if (saved) {
            const parsed = JSON.parse(saved);

            for (const page of Object.keys(customCategories)) {
                customCategories[page] =
                    Array.isArray(parsed[page]) ? parsed[page] : [];
            }
        }
    } catch (error) {
        console.error("카테고리 불러오기 오류:", error);
    }
}

/* ---------- 공통 함수 ---------- */

function setSaveStatus(message) {
    const status = document.getElementById("saveStatus");

    if (status) {
        status.textContent = message;
    }
}

function createRecordId() {
    if (window.crypto && crypto.randomUUID) {
        return crypto.randomUUID();
    }

    return Date.now().toString() +
        Math.random().toString(36).slice(2);
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[char];
    });
}

function money(value) {
    return Number(value || 0).toLocaleString("ko-KR") + "원";
}

/* ==========================================
   사용자 데이터 저장
========================================== */

/* ---------- 사용자 목록 불러오기 ---------- */

function loadUsers() {
    try {
        const saved = localStorage.getItem(USERS_KEY);

        if (!saved) return [];

        const users = JSON.parse(saved);

        if (!Array.isArray(users)) return [];

        return users.filter(user =>
            user &&
            typeof user.id === "string" &&
            typeof user.name === "string"
        );

    } catch (error) {
        console.error("사용자 불러오기 오류:", error);
        return [];
    }
}

/* ---------- 사용자 목록 저장 ---------- */

function saveUsers(users) {
    try {
        localStorage.setItem(
            USERS_KEY,
            JSON.stringify(users)
        );

        return true;

    } catch (error) {
        console.error("사용자 저장 오류:", error);

        alert("사용자 정보를 저장하지 못했습니다.");

        return false;
    }
}

/* ---------- 사용자별 기록 불러오기 ---------- */


/* ---------- 사용자별 기록 불러오기 ---------- */

function getDateStorageKey() {
    return STORAGE_KEY + "_" + selectedDate;
}

function normalizeData(parsed) {
    return {
        schedule: Array.isArray(parsed?.schedule) ? parsed.schedule : [],
        finance: Array.isArray(parsed?.finance) ? parsed.finance : [],
        inventory: Array.isArray(parsed?.inventory) ? parsed.inventory : [],
        hobbies: Array.isArray(parsed?.hobbies) ? parsed.hobbies : [],
        quickNote: typeof parsed?.quickNote === "string"
            ? parsed.quickNote : ""
    };
}

/* ---------- Supabase 기록 불러오기 ---------- */

async function loadData() {
    if (!currentUser || !selectedDate) {
        return createEmptyData();
    }

    try {
        const { data: cloudRecord, error } = await supabaseClient
            .from("daily_data")
            .select("data")
            .eq("user_id", currentUser.id)
            .eq("record_date", selectedDate)
            .maybeSingle();

        if (error) throw error;

        if (cloudRecord) {
            const loadedData = normalizeData(cloudRecord.data);

            localStorage.setItem(
                getDateStorageKey(),
                JSON.stringify(loadedData)
            );

            return loadedData;
        }

        // 클라우드에 기록이 없으면 기존 브라우저 백업 확인
        const saved = localStorage.getItem(getDateStorageKey());

        if (saved) {
            const localData = normalizeData(JSON.parse(saved));

            // 기존 브라우저 기록을 클라우드로 이전
            const { error: uploadError } = await supabaseClient
                .from("daily_data")
                .upsert({
                    user_id: currentUser.id,
                    record_date: selectedDate,
                    data: localData,
                    updated_at: new Date().toISOString()
                }, {
                    onConflict: "user_id,record_date"
                });

            if (uploadError) throw uploadError;

            return localData;
        }

        return createEmptyData();

    } catch (error) {
        console.error("클라우드 기록 불러오기 오류:", error);

        alert("클라우드 기록을 불러오지 못했습니다: " + error.message);

        return createEmptyData();
    }
}

/* ---------- Supabase 기록 저장 ---------- */

async function saveData() {
    if (!currentUser || !selectedDate) {
        return false;
    }

    try {
        // 브라우저에 먼저 백업
        localStorage.setItem(
            getDateStorageKey(),
            JSON.stringify(data)
        );

        setSaveStatus("● 클라우드 저장 중...");

        const { error } = await supabaseClient
            .from("daily_data")
            .upsert({
                user_id: currentUser.id,
                record_date: selectedDate,
                data: data,
                updated_at: new Date().toISOString()
            }, {
                onConflict: "user_id,record_date"
            });

        if (error) throw error;

        setSaveStatus("● 클라우드 저장 완료");

        return true;

    } catch (error) {
        console.error("클라우드 저장 오류:", error);

        setSaveStatus("● 클라우드 저장 실패");

        alert(
            "클라우드 저장에 실패했습니다.\n" +
            "브라우저 백업은 유지되어 있습니다.\n\n" +
            error.message
        );

        return false;
    }
}

/* ==========================================
   사용자 선택 화면
========================================== */

function renderUserSelect() {
    currentUser = null;

    setSaveStatus("● 로그인 필요");

    document.getElementById("homeButton").classList.add("hidden");
    document.getElementById("userButton").classList.add("hidden");

    view.innerHTML = `
        <section class="user-select-page">
            <div class="user-heading">
                <p class="eyebrow">WELCOME TO YOUR PRIVATE SPACE</p>
                <h1>MY UNIVERSE</h1>
                <p>이메일로 나만의 우주에 접속하세요.</p>
            </div>

            <div class="user-desk">
                <div class="auth-form">

                    <input
                        type="text"
                        id="authName"
                        placeholder="사용자 이름 (회원가입 시 입력)"
                    >

                    <input
                        type="email"
                        id="authEmail"
                        placeholder="이메일"
                    >

                    <input
                        type="password"
                        id="authPassword"
                        placeholder="비밀번호"
                    >

                    <button type="button" id="signUpButton">
                        회원가입
                    </button>

                    <button type="button" id="signInButton">
                        로그인
                    </button>

                    <p id="authMessage"></p>

                </div>
            </div>
        </section>
    `;

    document.getElementById("signUpButton")
        .addEventListener("click", signUpWithEmail);

    document.getElementById("signInButton")
        .addEventListener("click", signInWithEmail);
}
/* ==========================================
   이메일 회원가입
========================================== */

async function signUpWithEmail() {
    const name = document.getElementById("authName").value.trim();
    const email = document.getElementById("authEmail").value.trim();
    const password = document.getElementById("authPassword").value;
    const message = document.getElementById("authMessage");

    if (!name || !email || !password) {
        message.textContent = "이름, 이메일, 비밀번호를 모두 입력해 주세요.";
        return;
    }

    if (password.length < 6) {
        message.textContent = "비밀번호는 6자 이상이어야 합니다.";
        return;
    }

    message.textContent = "회원가입 처리 중...";

    const { data, error } = await supabaseClient.auth.signUp({
        email: email,
        password: password,
        options: {
            data: {
                name: name
            }
        }
    });

    if (error) {
        message.textContent = "회원가입 실패: " + error.message;
        return;
    }

    message.textContent =
        "가입 요청이 완료되었습니다. 이메일 인증 후 로그인해 주세요.";
}


/* ==========================================
   이메일 로그인
========================================== */

async function signInWithEmail() {
    const email = document.getElementById("authEmail").value.trim();
    const password = document.getElementById("authPassword").value;
    const message = document.getElementById("authMessage");

    if (!email || !password) {
        message.textContent = "이메일과 비밀번호를 입력해 주세요.";
        return;
    }

    message.textContent = "로그인 중...";

    const { data: authResult, error } = await supabaseClient.auth.signInWithPassword({
        email: email,
        password: password
    });

    if (error) {
        message.textContent = "로그인 실패: " + error.message;
        return;
    }

    const authUser = authResult.user;

    currentUser = {
        id: authUser.id,
        name: authUser.user_metadata.name || email
    };

    STORAGE_KEY = "myUniverseData_" + currentUser.id;

    const today = new Date();

    selectedDate =
        today.getFullYear() + "-" +
        String(today.getMonth() + 1).padStart(2, "0") + "-" +
        String(today.getDate()).padStart(2, "0");

    data = await loadData();

    loadCustomCategories();

    document.getElementById("homeButton").classList.remove("hidden");
    document.getElementById("userButton").classList.remove("hidden");

    setSaveStatus("● 로그인 완료");

    renderCalendar();
}

/* ==========================================
   사용자 추가
========================================== */

function addUser() {
    const name = prompt("사용자 이름을 입력하세요.");

    if (name === null) return;

    const cleanName = name.trim();

    if (!cleanName) {
        alert("사용자 이름을 입력해 주세요.");
        return;
    }

    if (cleanName.length > 30) {
        alert("사용자 이름은 30자 이하로 입력해 주세요.");
        return;
    }

    const users = loadUsers();

    const user = {
        id: createRecordId(),
        name: cleanName,
        createdAt: new Date().toISOString()
    };

    users.push(user);

    if (saveUsers(users)) {
        renderUserSelect();
    }
}

/* ==========================================
   사용자 선택
========================================== */

async function selectUser(id) { {
    const users = loadUsers();
    const user = users.find(item => item.id === id);

    if (!user) {
        alert("사용자를 찾을 수 없습니다.");
        renderUserSelect();
        return;
    }

    currentUser = user;

    STORAGE_KEY = "myUniverseData_" + user.id;

    const today = new Date();

    selectedDate =
        today.getFullYear() + "-" +
        String(today.getMonth() + 1).padStart(2, "0") + "-" +
        String(today.getDate()).padStart(2, "0");

    data = await loadData();

    loadCustomCategories();

    document.getElementById("homeButton").classList.remove("hidden");
    document.getElementById("userButton").classList.remove("hidden");

    setSaveStatus("● 저장 완료");

    renderCalendar();
}

/* ==========================================
   사용자 이름 수정
========================================== */

function renameUser(id) {
    const users = loadUsers();

    const user = users.find(item => item.id === id);

    if (!user) return;

    const newName = prompt(
        "새로운 사용자 이름을 입력하세요.",
        user.name
    );

    if (newName === null) return;

    const cleanName = newName.trim();

    if (!cleanName || cleanName.length > 30) {
        alert("1~30자 사이의 이름을 입력해 주세요.");
        return;
    }

    user.name = cleanName;

    if (saveUsers(users)) {
        renderUserSelect();
    }
}

/* ==========================================
   사용자 삭제
========================================== */

function deleteUser(id) {
    const users = loadUsers();

    const user = users.find(item => item.id === id);

    if (!user) return;

    const confirmed = confirm(
        `"${user.name}" 사용자를 삭제할까요?\n\n` +
        "이 사용자의 기록도 함께 삭제됩니다."
    );

    if (!confirmed) return;

    try {
        localStorage.removeItem("myUniverseData_" + id);

        const remainingUsers = users.filter(
            item => item.id !== id
        );

        if (saveUsers(remainingUsers)) {
            renderUserSelect();
        }

    } catch (error) {
        console.error("사용자 삭제 오류:", error);

        alert("사용자를 삭제하지 못했습니다.");
    }
}

/* ==========================================
   MY UNIVERSE
   PART 1.5
   탁상 달력
========================================== */

let calendarYear = new Date().getFullYear();
let calendarMonth = new Date().getMonth();

/* ---------- 달력 화면 ---------- */

function renderCalendar() {
    if (!currentUser) {
        renderUserSelect();
        return;
    }

    currentPage = "calendar";

    const today = new Date();

    const firstDay = new Date(
        calendarYear,
        calendarMonth,
        1
    ).getDay();

    const lastDate = new Date(
        calendarYear,
        calendarMonth + 1,
        0
    ).getDate();

    let daysHTML = "";

    /* 빈 날짜 */

    for (let i = 0; i < firstDay; i++) {
        daysHTML += `<div class="calendar-empty"></div>`;
    }

    /* 날짜 생성 */

    for (let day = 1; day <= lastDate; day++) {
        const isToday =
            calendarYear === today.getFullYear() &&
            calendarMonth === today.getMonth() &&
            day === today.getDate();

        const dateValue =
            calendarYear + "-" +
            String(calendarMonth + 1).padStart(2, "0") + "-" +
            String(day).padStart(2, "0");

        daysHTML += `
            <button
                type="button"
                class="calendar-day ${isToday ? "today" : ""}"
                data-date="${dateValue}">

                ${day}

                ${isToday
                    ? `<small>오늘</small>`
                    : ""}

            </button>
        `;
    }

    view.innerHTML = `
        <section class="calendar-page">

            <div class="calendar-heading">

                <p class="eyebrow">
                    YOUR PERSONAL TIME
                </p>

                <h1>
                    ${escapeHTML(currentUser.name)}님의 달력
                </h1>

                <p>
                    기록하고 싶은 날짜를 선택하세요.
                </p>

            </div>

            <div class="desk-calendar">

                <div class="calendar-top">

                    <div class="calendar-rings">
                        <span></span>
                        <span></span>
                        <span></span>
                    </div>

                </div>

                <div class="calendar-paper">

                    <div class="calendar-controls">

                        <button
                            type="button"
                            id="prevMonth">
                            ❮
                        </button>

                        <div>

                            <span class="calendar-year">
                                ${calendarYear}
                            </span>

                            <h2>
                                ${calendarMonth + 1}월
                            </h2>

                        </div>

                        <button
                            type="button"
                            id="nextMonth">
                            ❯
                        </button>

                    </div>

                    <div class="calendar-weekdays">
                        <span>일</span>
                        <span>월</span>
                        <span>화</span>
                        <span>수</span>
                        <span>목</span>
                        <span>금</span>
                        <span>토</span>
                    </div>

                    <div class="calendar-grid">
                        ${daysHTML}
                    </div>

                </div>

            </div>

            <div class="calendar-footer">
                SELECT YOUR DAY · CREATE YOUR STORY
            </div>

        </section>
    `;

    /* 이전 달 */

    document.getElementById("prevMonth")
        .addEventListener("click", () => {

            calendarMonth--;

            if (calendarMonth < 0) {
                calendarMonth = 11;
                calendarYear--;
            }

            renderCalendar();
        });

    /* 다음 달 */

    document.getElementById("nextMonth")
        .addEventListener("click", () => {

            calendarMonth++;

            if (calendarMonth > 11) {
                calendarMonth = 0;
                calendarYear++;
            }

            renderCalendar();
        });

    /* 날짜 선택 */

    view.querySelectorAll(".calendar-day")
    .forEach(button => {

        button.addEventListener("click", async () => {

            selectedDate = button.dataset.date;

            data = await loadData();

            setSaveStatus("● 저장 완료");

            renderHome();
        });

    });
}

/* ==========================================
   MY UNIVERSE
   PART 2 / 3
   책상 및 관리 화면
========================================== */

/* ==========================================
   메인 책상 화면
========================================== */

function renderHome() {
    currentPage = "home";

    if (!currentUser) {
        renderUserSelect();
        return;
    }

    view.innerHTML = `
        <section class="desk">

            <div class="desk-heading">

                <button
                    class="home-button"
                    type="button"
                    onclick="renderCalendar()">
                    📅 달력으로 돌아가기
                </button>

                <p>THE PRIVATE DESK</p>

                <h1>
                    나만의 시간을 기록하는 공간.
                </h1>

                <span>
                    ${escapeHTML(currentUser.name)}님의 책상입니다.
                </span>

                <p class="selected-date">
                    📅 ${selectedDate || "날짜를 선택해 주세요"}
                </p>

            </div>

            <div class="notebook-area">

                <button class="notebook" data-page="schedule">

                    <span class="notebook-icon">📅</span>

                    <h2>일정 노트</h2>

                    <p>일정과 할 일을 기록하세요.</p>

                    <small>MY SCHEDULE</small>

                </button>

                <button class="notebook" data-page="finance">

                    <span class="notebook-icon">💰</span>

                    <h2>가계부</h2>

                    <p>나의 수입과 지출을 관리하세요.</p>

                    <small>MY FINANCE</small>

                </button>

                <button class="notebook" data-page="inventory">

                    <span class="notebook-icon">📦</span>

                    <h2>물품 노트</h2>

                    <p>내가 가진 물건을 정리하세요.</p>

                    <small>MY COLLECTION</small>

                </button>

                <button class="notebook" data-page="hobbies">

                    <span class="notebook-icon">📚</span>

                    <h2>취미 노트</h2>

                    <p>영화, 책, 게임을 기록하세요.</p>

                    <small>MY HOBBIES</small>

                </button>

            </div>

            <div class="quick-note">

                <h3>✒ Quick Note</h3>

                <textarea
                    id="quickNote"
                    placeholder="책상 위 메모지에 오늘의 생각을 적어보세요..."
                >${escapeHTML(data.quickNote)}</textarea>

            </div>

        </section>
    `;

    document.getElementById("quickNote")
        .addEventListener("input", async event => {

            data.quickNote = event.target.value;

            await saveData();

        });
}

/* ==========================================
   관리 화면
========================================== */

function renderPage(page) {
    if (!currentUser) {
        renderUserSelect();
        return;
    }

    currentPage = page;

    const config = categories[page];

    if (!config) return;

    const records = data[page];

    let summary = "";

    /* ---------- 가계부 요약 ---------- */

    if (page === "finance") {

        const income = records
            .filter(item => item.kind === "income")
            .reduce(
                (sum, item) => sum + Number(item.amount || 0),
                0
            );

        const expense = records
            .filter(item => item.kind === "expense")
            .reduce(
                (sum, item) => sum + Number(item.amount || 0),
                0
            );

        summary = `
            <div class="finance-summary">

                <div class="summary-box">

                    <span>총 수입</span>

                    <strong>${money(income)}</strong>

                </div>

                <div class="summary-box">

                    <span>총 지출</span>

                    <strong>${money(expense)}</strong>

                </div>

                <div class="summary-box">

                    <span>수입 - 지출</span>

                    <strong>${money(income - expense)}</strong>

                </div>

            </div>
        `;
    }

    /* ---------- 기록 목록 ---------- */

    const recordHTML = records.length

        ? records.map(item => `

            <article class="record">

                <div>

                    <h3>
                        ${escapeHTML(item.title)}
                    </h3>

                    <p>
                        ${escapeHTML(item.category || "미분류")}
                    </p>

                    ${page === "finance"
                        ? `

                            <div class="record-amount">

                                ${item.kind === "income"
                                    ? "수입 +"
                                    : "지출 -"}

                                ${money(item.amount)}

                            </div>

                        `
                        : ""
                    }

                    <small>
                        ${escapeHTML(item.date || "")}
                    </small>

                    <p>
                        ${escapeHTML(item.memo || "")}
                    </p>

                </div>

                <div class="record-actions">

                    <button
                        type="button"
                        data-action="edit"
                        data-id="${escapeHTML(item.id)}">

                        수정

                    </button>

                    <button
                        type="button"
                        data-action="delete"
                        data-id="${escapeHTML(item.id)}">

                        삭제

                    </button>

                </div>

            </article>

        `).join("")

        : `

            <div class="empty">

                아직 기록이 없습니다.

                <br><br>

                새로운 기록을 추가해 보세요.

            </div>

        `;

    /* ---------- 화면 출력 ---------- */

    view.innerHTML = `

        <section class="inner-page">

            <div class="page-heading">

                <p class="eyebrow">
                    MY PERSONAL RECORD
                </p>

                <h1>
                    ${config.icon} ${config.title}
                </h1>

                <p>
                    ${config.subtitle}
                </p>

            </div>

            ${summary}

            <div class="toolbar">

                <span>
                    총 ${records.length}개의 기록
                </span>

                <button
                    type="button"
                    class="primary-button"
                    id="addButton">

                    + 새 기록 추가

                </button>

            </div>

            <div class="record-list">

                ${recordHTML}

            </div>

        </section>

    `;

    document.getElementById("addButton")
        .addEventListener("click", () => {

            openModal(page);

        });
}

/* ==========================================
   MY UNIVERSE
   PART 3 / 3
   기록 관리 및 이벤트 연결
========================================== */

/* ==========================================
   기록 작성 창
========================================== */

function openModal(page, id = null) {

    if (!currentUser) return;

    editingId = id;

    const item = id
        ? data[page].find(record => record.id === id)
        : null;

    if (id && !item) {
        alert("기록을 찾을 수 없습니다.");
        return;
    }

    document.getElementById("modalTitle").textContent =
        item ? "기록 수정" : "새로운 기록";

    form.reset();

    document.getElementById("recordTitle").value =
        item?.title || "";

    const categoryInput =
        document.getElementById("recordCategory");

    categoryInput.innerHTML = `
        <option value="">카테고리 선택</option>

        ${getCategories(page).map(category => `
            <option value="${escapeHTML(category)}">
                ${escapeHTML(category)}
            </option>
        `).join("")}
    `;

    categoryInput.value = item?.category || "";

    /* ---------- 카테고리 삭제 ---------- */

    const deleteCategoryButton =
        document.getElementById("deleteCategoryButton");

    if (deleteCategoryButton) {

        deleteCategoryButton.onclick = () => {

            const selectedCategory = categoryInput.value;

            if (!selectedCategory) {
                alert("삭제할 카테고리를 선택해 주세요.");
                return;
            }

            if (!customCategories[page].includes(selectedCategory)) {
                alert("기본 카테고리는 삭제할 수 없습니다.");
                return;
            }

            if (!confirm(`'${selectedCategory}' 카테고리를 삭제할까요?`)) {
                return;
            }

            deleteCustomCategory(page, selectedCategory);

            openModal(page);
        };
    }

    /* ---------- 카테고리 추가 ---------- */

    const categoryButton =
        document.getElementById("addCategoryButton");

    if (categoryButton) {

        categoryButton.onclick = () => {
            addCustomCategory(page);
        };
    }

    /* ---------- 날짜 및 메모 ---------- */

    document.getElementById("recordDate").value =
        item?.date ||
        selectedDate ||
        new Date().toISOString().slice(0, 10);

    document.getElementById("recordMemo").value =
        item?.memo || "";

    /* ---------- 가계부 입력창 ---------- */

    financeFields.classList.toggle(
        "hidden",
        page !== "finance"
    );

    if (page === "finance") {

        document.getElementById("recordKind").value =
            item?.kind || "expense";

        document.getElementById("recordAmount").value =
            item?.amount ?? "";
    }

    modal.dataset.page = page;

    modal.classList.remove("hidden");
}

/* ==========================================
   기록 작성 창 닫기
========================================== */

function closeModal() {

    modal.classList.add("hidden");

    editingId = null;
}

/* ==========================================
   기록 저장
========================================== */

form.addEventListener("submit", async event => {

    event.preventDefault();

    if (!currentUser) return;

    const page = modal.dataset.page;

    if (!categories[page]) return;

    const record = {

        id: editingId || createRecordId(),

        title: document
            .getElementById("recordTitle")
            .value.trim(),

        category: document
            .getElementById("recordCategory")
            .value.trim(),

        date: document
            .getElementById("recordDate")
            .value,

        memo: document
            .getElementById("recordMemo")
            .value.trim()

    };

    if (!record.title) {

        alert("제목을 입력해 주세요.");

        return;

    }

    /* ---------- 가계부 데이터 ---------- */

    if (page === "finance") {

        record.kind = document
            .getElementById("recordKind")
            .value;

        record.amount = Number(
            document.getElementById("recordAmount").value
        );

        if (
            !Number.isFinite(record.amount) ||
            record.amount < 0
        ) {

            alert("올바른 금액을 입력해 주세요.");

            return;

        }
    }

    /* ---------- 수정 또는 신규 저장 ---------- */

    if (editingId) {

        const index = data[page].findIndex(
            item => item.id === editingId
        );

        if (index !== -1) {

            data[page][index] = record;

        } else {

            alert("수정할 기록을 찾을 수 없습니다.");

            return;

        }

    } else {

        data[page].unshift(record);

    }

    if (await saveData()) {

        closeModal();

        renderPage(page);

    }

});

/* ==========================================
   화면 클릭 이벤트
========================================== */

view.addEventListener("click", async event => {

    /* ---------- 사용자 이름 수정 및 삭제 ---------- */

    const userAction = event.target.closest(
        "[data-user-action]"
    );

    if (userAction) {

        const id = userAction.dataset.id;

        if (userAction.dataset.userAction === "rename") {

            renameUser(id);

        }

        if (userAction.dataset.userAction === "delete") {

            deleteUser(id);

        }

        return;

    }

    /* ---------- 사용자 선택 ---------- */

    const userCard = event.target.closest(
        "[data-user-select]"
    );

    if (userCard) {

        await selectUser(userCard.dataset.userSelect);

        return;

    }

    /* ---------- 노트 선택 ---------- */

    const notebook = event.target.closest("[data-page]");

    if (notebook) {

        renderPage(notebook.dataset.page);

        return;

    }

    /* ---------- 기록 수정 및 삭제 ---------- */

    const button = event.target.closest("[data-action]");

    if (!button) return;

    const id = button.dataset.id;

    if (button.dataset.action === "edit") {

        openModal(currentPage, id);

        return;

    }

    if (button.dataset.action === "delete") {

        const confirmed = confirm(
            "이 기록을 삭제할까요?"
        );

        if (!confirmed) return;

        data[currentPage] = data[currentPage].filter(
            item => item.id !== id
        );

        if (await saveData()) {

            renderPage(currentPage);

        }

    }

});

/* ==========================================
   팝업 이벤트
========================================== */

/* ---------- 닫기 버튼 ---------- */

document.getElementById("closeModal")
    .addEventListener("click", closeModal);

/* ---------- 팝업 바깥 클릭 ---------- */

modal.addEventListener("click", event => {

    if (event.target === modal) {

        closeModal();

    }

});

/* ==========================================
   상단 메뉴
========================================== */

/* ---------- 책상으로 이동 ---------- */

document.getElementById("homeButton")
    .addEventListener("click", () => {

        if (currentUser) {

            renderHome();

        } else {

            renderUserSelect();

        }

    });

/* ---------- 사용자 변경 ---------- */

document.getElementById("userButton")
    .addEventListener("click", async () => {

        if (!currentUser) return;

        const confirmed = confirm(
            "현재 공간에서 로그아웃할까요?"
        );

        if (!confirmed) return;

        const { error } = await supabaseClient.auth.signOut();

        if (error) {
            alert("로그아웃 실패: " + error.message);
            return;
        }

        closeModal();
        currentUser = null;
        renderUserSelect();

    });

/* ==========================================
   사용자 카테고리 추가 및 삭제
========================================== */

function addCustomCategory(page) {

    if (!currentUser) return;

    const name = prompt("새로운 카테고리 이름을 입력하세요.");

    if (name === null) return;

    const cleanName = name.trim();

    if (!cleanName) {

        alert("카테고리 이름을 입력해 주세요.");

        return;

    }

    const categories = getCategories(page);

    if (categories.includes(cleanName)) {

        alert("이미 존재하는 카테고리입니다.");

        return;

    }

    customCategories[page].push(cleanName);

    saveCustomCategories();

    openModal(page);

}

function deleteCustomCategory(page, name) {

    if (!customCategories[page]) return;

    customCategories[page] =
        customCategories[page].filter(item => item !== name);

    saveCustomCategories();

}

/* ==========================================
   최초 실행
========================================== */

async function initializeAuth() {
    const { data: sessionData, error } =
        await supabaseClient.auth.getSession();

    if (error || !sessionData.session) {
        renderUserSelect();
        return;
    }

    const authUser = sessionData.session.user;

    currentUser = {
        id: authUser.id,
        name: authUser.user_metadata.name || authUser.email
    };

    STORAGE_KEY = "myUniverseData_" + currentUser.id;

    const today = new Date();

    selectedDate =
        today.getFullYear() + "-" +
        String(today.getMonth() + 1).padStart(2, "0") + "-" +
        String(today.getDate()).padStart(2, "0");

    data = await loadData();

    loadCustomCategories();

    document.getElementById("homeButton").classList.remove("hidden");
    document.getElementById("userButton").classList.remove("hidden");

    setSaveStatus("● 로그인 유지");

    renderCalendar();
}

initializeAuth();

/* ==========================================
   MY UNIVERSE
   JAVASCRIPT END
========================================== */
