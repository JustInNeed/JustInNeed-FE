import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui";
import styles from "./page.module.css";

// 개인정보처리방침 (#119). 크롬 웹 스토어 등록에 이 주소가 필요하다(확장 레포 #90). 로그인 없이 열린다.
// 보관 기간은 실제 코드 기준(12-01): BE SessionRawPayload.RETENTION_DAYS 21 · application.yml completed-chunk-retention 3d ·
//   확장 bg-sink KEEP_MS 3일 · 세션 삭제 = 표시만(BrowsingSession.delete) + 청크 삭제 · 탈퇴 = Member.anonymize. 바뀌면 여기도.
// 문의 = 서현 연락처(12-01 서현). 원본 따로 보관 문구는 BE RawPayloadCleanupScheduler 주석(삭제 전 백업) 기준 — 실제로 하는지 팀 확인 중.

// 절 제목 — 사이드바 로고와 같은 새싹 아이콘을 작게 붙인다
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
          JustInNeed(웹사이트와 크롬 확장 프로그램)가 어떤 정보를 모으고, 어디에 쓰고, 누구에게 보내는지 적었어요.
        </p>

        <Section>1. 모으는 정보</Section>
        <h3>회원 정보</h3>
        <ul>
          <li>카카오 · 네이버 로그인으로 받는 회원 식별 번호와 이메일</li>
          <li>가입할 때 정한 닉네임</li>
          <li>웹사이트에서 직접 넣은 정보: 수집 제외 URL, 해시태그 · 북마크, 프로필 소개, 공개 설정</li>
          <li>탈퇴할 때 적은 탈퇴 사유와 탈퇴 시각</li>
        </ul>
        <h3>읽기 기록 (크롬 확장 프로그램)</h3>
        <p>
          확장 프로그램 팝업의 <strong>[기록 시작]</strong>(또는 웹사이트 사이드바의 <strong>[수집 시작]</strong>)을 누른
          뒤부터 <strong>[기록 정지]</strong>를 누르거나, 로그아웃하거나, 한동안 움직임이 없어 저절로 멈출 때까지만 모아요.
          처음 시작하기 전에 아래 내용을 안내하고 확인을 받아요.
        </p>
        <ul>
          <li>읽은 웹페이지의 주소 · 제목 · 직전 페이지 주소, 검색해서 들어왔으면 그 검색어</li>
          <li>화면에 보인 본문 글(문단 단위)과, 그중 어느 부분이 화면에 보였는지</li>
          <li>스크롤 위치, 마우스 커서 위치와 움직인 양</li>
          <li>글을 선택하거나 복사했을 때 그 범위와 글</li>
          <li>탭 전환 · 창 전환 시각</li>
          <li>입력 칸(검색창 등)에 글자를 쳤는지 여부(횟수만 — 친 내용은 모으지 않아요)</li>
          <li>
            글 본문 안의 편집 칸(댓글 편집기 · 노션 문서 등)에 있는 글 — 화면의 본문처럼 기록돼요. 그 칸에 쓴 글도 기록될 수
            있어요.
          </li>
          <li>브라우저 종류, 화면 크기와 확대 배율</li>
        </ul>

        <Section>2. 모으지 않는 것</Section>
        <ul>
          <li>비밀번호, 입력 칸(검색창 등)에 쓴 내용</li>
          <li>로그인 · 회원가입 화면(주소로 알아볼 수 있는 곳), 구글 · 네이버 · 다음의 검색 결과와 첫 화면</li>
          <li>
            설정의 &ldquo;수집 제외 URL&rdquo;에 있는 사이트(인스타그램 · Gmail 처럼 기록할 필요가 없는 사이트 여러 곳이 기본으로
            들어가 있고, 직접 더하거나 뺄 수 있어요)
          </li>
          <li>[기록 시작]을 누르기 전, [기록 정지]를 누른 뒤의 활동</li>
        </ul>

        <Section>3. 쓰는 곳</Section>
        <ul>
          <li>내가 오래 · 집중해서 읽은 부분을 골라, 읽은 글을 요약 · 마인드맵으로 정리해 보여 드려요.</li>
          <li>광고, 판매, 신용 평가 등 이 서비스와 상관없는 일에는 쓰지 않아요.</li>
        </ul>

        <Section>4. 보내는 곳</Section>
        <ul>
          <li>
            읽기 기록은 30초마다 JustInNeed 서버(api.justinneed.xyz)로 암호화(HTTPS)해서 보내고, JustInNeed 분석 서버에서
            집중해 읽은 부분을 골라요.
          </li>
          <li>
            요약 · 마인드맵을 만들 때, 골라낸 본문 글 · 그 글의 제목 · 검색어 · 얼마나 집중해 읽었는지 점수를 OpenAI(GPT)에
            보내요.
          </li>
          <li>마인드맵 · 세션을 직접 공개로 바꾸면, 고른 공개 범위(전체 또는 원문 링크만)만큼 다른 회원에게 보여요.</li>
          <li>이 밖의 다른 회사나 사람에게는 정보를 팔거나 넘기지 않아요.</li>
        </ul>

        <Section>5. 보관 기간</Section>
        <h3>브라우저(확장 프로그램) 안</h3>
        <ul>
          <li>이 브라우저에 남은 읽기 기록은 다음에 [기록 시작]을 누르거나 [이 브라우저의 기록 지우기]를 누를 때까지 있어요.</li>
          <li>
            서버로 아직 못 보낸 기록은 3일 동안 보관했다가 지워요. 다른 계정으로 로그인하면 앞 계정의 못 보낸 기록은 바로 지워요.
          </li>
        </ul>
        <h3>서버</h3>
        <ul>
          <li>
            30초마다 받은 기록 조각은 분석에 성공하면 마지막 조각을 받은 지 3일 뒤에, 분석이 실패하면 21일 뒤에 지워요.
          </li>
          <li>
            조각을 합친 읽기 기록 원본은 분석이 끝나거나 실패한 날부터 21일 뒤에 지워요. 분석을 기다리는 동안에는 보관해요.
          </li>
          <li>
            분석이 제대로 되는지 확인하고 고치기 위해, 원본을 지우기 전에 일부를 따로 보관해 둘 수 있어요. 이 보관본은 공개하지
            않고 분석을 확인 · 개선하는 데만 써요.
          </li>
          <li>회원 정보는 탈퇴할 때까지 보관해요.</li>
          <li>
            요약 · 마인드맵 같은 분석 결과는 기간을 정하지 않고 보관해요. 세션을 지우면 화면에서는 사라지지만 서버에는 지운 표시를 한
            채 남고, 탈퇴한 뒤에도 회원 번호에 묶인 채 남아요(이메일 · 닉네임은 지워져 누구 것인지 알 수 없어요).
          </li>
        </ul>

        <Section>6. 지우는 법</Section>
        <ul>
          <li>
            웹사이트의 &ldquo;세션 목록&rdquo;에서 세션을 열어, 상세 화면에서 기록을 하나씩 지울 수 있어요. 지우면 화면과 공개
            목록에서 바로 사라지고 받은 기록 조각도 바로 지워요. 합친 원본은 5번의 기한에 지워져요.
          </li>
          <li>
            설정 &gt; 계정에서 탈퇴할 수 있어요. 탈퇴하면 이메일 · 닉네임 · 소셜 로그인 식별 번호 · 프로필 소개를 바로 지우고 공개한
            카드도 내려요. 탈퇴 사유와 시각은 남아요.
          </li>
          <li>
            확장 프로그램 팝업의 [이 브라우저의 기록 지우기]로 아직 서버로 가지 않은 기록과 이 브라우저에 남은 기록을 지울 수
            있어요.
          </li>
        </ul>

        <Section>7. 문의</Section>
        <p>
          개인정보 처리에 대한 문의 · 열람 · 삭제 요청은 아래로 연락해 주세요.
          <br />
          담당: 김서현 · <a href="mailto:beolene@gmail.com">beolene@gmail.com</a>
        </p>

        <p className={styles.foot}>
          <Link href="/">처음으로</Link>
        </p>
      </article>
    </main>
  );
}
