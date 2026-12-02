import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui";
import styles from "./page.module.css";

// 개인정보처리방침 (#119). 로그인 없이 열려요.
// 근거(12-02 확인): 보관 = BE SessionRawPayload.RETENTION_DAYS 21 · completed-chunk-retention 3d · 확장 KEEP_MS 3일.
//   세션 삭제 · 탈퇴 = BE PR #149(148-feature-withdraw-erase-data) 기준 — 그 PR 이 운영에 나간 뒤에 이 페이지를 배포한다.
//   OpenAI = AI 레포 chat.completions(gpt-4o-mini, store 안 씀) · OpenAI "Your data" 문서(남용 감시 최대 30일 · 학습 안 함).
//   국외 이전 근거(처리 위탁 · 처리방침 공개)는 법률 확인 전 — 바꾸면 여기도. 저장 시 암호화는 확인 안 돼 쓰지 않음.

function Section({ children }: { children: ReactNode }) {
  return (
    <h2>
      <span className={styles.mark} aria-hidden="true">
        <Icon name="sprout" size={14} stroke={2} />
      </span>
      {children}
    </h2>
  );
}

export const metadata: Metadata = {
  title: "개인정보처리방침 — JustInNeed",
};

export default function PrivacyPage() {
  return (
    <main className={styles.page}>
      <article className={styles.doc}>
        <Link href="/" className={styles.brand} aria-label="JustInNeed 처음으로">
          <span className={styles.logo}>
            <Icon name="sprout" size={18} stroke={2} />
          </span>
          <span className={styles.brandName}>JustInNeed</span>
        </Link>
        <h1>개인정보처리방침</h1>
        <p className={styles.lead}>
          JustInNeed 웹사이트와 크롬 확장 프로그램이 어떤 정보를 모으고, 어디에 쓰며, 언제 지우는지 안내해요.
        </p>

        <Section>1. 모으는 정보</Section>
        <h3>회원 정보</h3>
        <ul>
          <li>서비스에서 부여한 회원 번호, 카카오 · 네이버 로그인으로 받는 식별 번호와 이메일</li>
          <li>닉네임, 프로필 소개, 수집 제외 URL, 해시태그 · 북마크, 공개 설정</li>
          <li>회원 탈퇴 사유와 탈퇴 시각</li>
        </ul>
        <h3>읽기 기록 (크롬 확장 프로그램)</h3>
        <p>처음 기록하기 전에 확장 프로그램에서 수집 내용을 안내하고 확인을 받아요.</p>
        <p>
          확장 팝업의 <strong>[기록 시작]</strong> 또는 웹 사이드바의 <strong>[수집 시작]</strong>을 누르면 기록을 시작해요.
        </p>
        <p>
          직접 정지하거나 로그아웃하면 기록을 멈춰요. 크롬 안에서 10분 동안 움직임이 없거나 크롬을 벗어난 상태가 30분
          이어져도 자동으로 멈춰요.
        </p>
        <ul>
          <li>읽은 페이지의 주소와 제목, 브라우저가 알려주는 이전 페이지 주소와 검색어</li>
          <li>읽은 페이지의 본문(문단 단위)과 그중 어느 부분이 화면에 보였는지. 화면 밖 문단도 포함될 수 있어요.</li>
          <li>스크롤 위치, 마우스 커서 위치와 움직인 양</li>
          <li>본문에서 선택하거나 복사한 글과 그 범위</li>
          <li>탭 · 창을 바꾼 시각과 입력 동작 횟수</li>
          <li>브라우저 정보(사용자 에이전트), 화면 크기와 확대 배율</li>
          <li>읽기 기록을 회원 계정과 연결하는 회원 번호</li>
        </ul>
        <p>
          본문 안의 편집 칸(댓글 편집기 · 노션 문서 등)에 들어 있는 글은 본문과 함께 기록될 수 있어요. 그 칸에 직접 쓴 글도
          포함될 수 있어요.
        </p>

        <Section>2. 기록에서 제외하는 것</Section>
        <ul>
          <li>비밀번호와 일반 입력 칸(검색창이나 텍스트 입력 칸 등)에 입력한 값</li>
          <li>주소로 구분할 수 있는 로그인 · 회원가입 화면과 구글 · 네이버 · 다음의 검색 결과 및 첫 화면</li>
          <li>설정에서 수집 제외로 정한 사이트. 기본 목록에 사이트를 직접 더하거나 뺄 수 있어요.</li>
        </ul>

        <Section>3. 쓰는 곳</Section>
        <ul>
          <li>회원 정보를 로그인, 계정 관리, 서비스 설정에 써요.</li>
          <li>읽기 기록을 분석해 집중해서 읽은 부분을 고르고, 그 글의 요약과 마인드맵을 보여 드려요.</li>
        </ul>
        <h3>Chrome 웹 스토어 제한된 사용 요건</h3>
        <p>
          JustInNeed는 크롬 확장 프로그램에서 받은 사용자 데이터를{" "}
          <a href="https://developer.chrome.com/docs/webstore/program-policies/user-data-faq">
            Chrome 웹 스토어 사용자 데이터 정책
          </a>
          과 <a href="https://developer.chrome.com/docs/webstore/program-policies/limited-use">제한된 사용(Limited Use) 요건</a>
          에 따라 처리해요.
        </p>
        <p>
          이 데이터는 안내한 읽기 분석 기능을 제공하는 데 필요한 범위에서만 써요. 다른 곳에 보내는 정보는 아래에 안내한
          기능을 제공하는 데 필요한 항목으로 제한해요. 광고나 신용 평가에 쓰거나 판매하지 않아요.
        </p>
        <p>
          운영·지원 과정에서 사람이 사용자 데이터를 직접 읽는 것은 원칙적으로 허용하지 않아요. 사용자가 특정 데이터의
          열람에 명시적으로 동의한 경우, 법에 맞게 집계하고 익명 처리한 데이터를 내부 운영에 쓰는 경우, 보안상 필요한
          경우 또는 법을 지키는 데 필요한 경우에만 예외로 해요.
        </p>

        <Section>4. 정보를 보내거나 공개하는 경우</Section>
        <h3>JustInNeed 서버</h3>
        <p>
          읽기 기록을 약 30초마다 JustInNeed 서버(api.justinneed.xyz)로 HTTPS를 통해 보내요. 집중해 읽은 부분을 고르고
          글을 숫자로 바꾸어 비교하는 작업(임베딩)은 JustInNeed 분석 서버에서 처리해요.
        </p>
        <h3>요약 · 마인드맵 생성 (OpenAI · 국외 이전)</h3>
        <p>
          요약과 마인드맵을 만드는 일을 OpenAI에 맡기고 있어요. 이를 위해 아래 정보가 미국으로 옮겨져요. 서비스 제공을 위한 처리
          위탁으로, 이 처리방침에 공개하고 옮겨요(개인정보 보호법 제28조의8 제1항 제3호).
        </p>
        <ul>
          <li>이전받는 자: OpenAI OpCo, LLC (개인정보 문의 dsar@openai.com)</li>
          <li>이전 국가: 미국</li>
          <li>이전 시기 · 방법: 요약 · 마인드맵을 만들 때마다 인터넷(HTTPS)으로 OpenAI API에 보내요.</li>
          <li>이전 항목: 골라낸 본문 글, 그 글의 제목, 검색어, 집중 점수</li>
          <li>이용 목적: 요약과 마인드맵 만들기</li>
          <li>
            보유 · 이용 기간: OpenAI는 남용을 막기 위해 최대 30일 보관한 뒤 지우고, 모델 학습에는 쓰지 않아요(OpenAI API
            데이터 정책 기준).
          </li>
          <li>
            거부 방법과 효과: 원하지 않으면 기록을 시작하지 않거나 아래 문의 이메일로 알려 주세요. 거부하면 요약과 마인드맵을
            만들 수 없어요.
          </li>
        </ul>
        <h3>사용자가 정한 공개 범위</h3>
        <p>
          세션이나 마인드맵을 직접 공개하면, 선택한 범위(전체 또는 원문 링크만)에 따라 다른 회원이 볼 수 있어요.
        </p>

        <Section>5. 보관 기간</Section>
        <h3>이 브라우저</h3>
        <ul>
          <li>브라우저에 남은 읽기 기록은 다음 기록을 시작하거나 [이 브라우저의 기록 지우기]를 누를 때까지 보관해요.</li>
          <li>
            서버로 보내려고 대기 중인 기록 조각은 별도로 3일 동안 보관해요. 다른 계정으로 로그인하면 이전 계정의 대기 중인
            조각을 바로 지워요.
          </li>
        </ul>
        <h3>JustInNeed 서버</h3>
        <ul>
          <li>받은 기록 조각은 분석에 성공하면 마지막 조각을 받은 날부터 3일, 실패하면 실패한 날부터 21일 동안 보관해요.</li>
          <li>조각을 합친 원본은 분석을 기다리는 동안 보관하고, 분석이 끝난 날(성공 또는 실패)부터 21일 뒤에 지워요.</li>
          <li>요약 · 마인드맵과 방문 페이지 목록은 세션을 지우거나 탈퇴할 때까지 보관해요.</li>
          <li>이메일 · 닉네임 · 소셜 로그인 식별 번호 · 프로필 소개는 회원 탈퇴 때까지 보관해요.</li>
        </ul>

        <Section>6. 기록 삭제 · 회원 탈퇴와 파기</Section>
        <h3>브라우저 기록 삭제</h3>
        <p>
          확장 팝업의 [이 브라우저의 기록 지우기]를 누르면 브라우저에 남은 읽기 기록과 미전송 기록을 지워요. 이미 서버로
          보낸 기록은 웹의 세션 목록에서 지울 수 있어요.
        </p>
        <h3>세션 삭제</h3>
        <p>
          웹의 세션 목록에서 세션을 열어 삭제할 수 있어요. 삭제하면 그 세션의 요약 · 마인드맵 · 분석 결과 · 읽기 기록 원본 · 기록
          조각을 서버에서 바로 지우고, 화면과 공개 목록에서도 사라져요.
        </p>
        <p>
          세션 목록의 한 줄(제목과 시각)은 확장 프로그램이 늦게 보낸 기록을 버리는 데 쓰려고 삭제 표시를 붙여 남겨 둬요.
        </p>
        <h3>회원 탈퇴</h3>
        <p>
          웹의 설정에서 계정 메뉴를 열어 탈퇴할 수 있어요. 탈퇴하면 이메일 · 닉네임 · 소셜 로그인 식별 번호를 지우고, 모든
          세션 · 요약 · 마인드맵 · 분석 결과 · 읽기 기록, 설정(수집 제외 URL 등), 커뮤니티 활동(프로필 · 해시태그 · 북마크 ·
          팔로우 · 좋아요 · 공개 카드)을 바로 지워요. 로그인 연결도 끊겨요.
        </p>
        <p>
          회원 번호와 탈퇴 사유 · 시각은 남아요. 다른 회원이 북마크한 공개 마인드맵 칸의 연결 정보는 남을 수 있어요.
        </p>

        <Section>7. 내 정보에 관한 권리와 문의</Section>
        <p>
          본인이나 법정대리인이 개인정보 열람, 정정·삭제, 처리 정지 또는 동의 철회를 요청할 수 있어요. 아래 이메일로
          연락해 주세요.
        </p>
        <p>
          개인정보 처리 담당 김서현 · <a href="mailto:beolene@gmail.com">beolene@gmail.com</a>
        </p>
        <p className={styles.effective}>시행일: 2026년 12월 2일</p>

        <p className={styles.foot}>
          <Link href="/">처음으로</Link>
        </p>
      </article>
    </main>
  );
}
