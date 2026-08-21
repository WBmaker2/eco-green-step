(function (global) {
  const activities = [
    {
      id: "meal",
      category: "식사",
      icon: "🍽️",
      color: "#e98235",
      title: "남은 양을 살펴보기",
      prompt: "오늘 급식이나 밥을 먹고 남은 양을 살펴보세요.",
      unit: "g",
      unitLabel: "남은 양",
      hint: "저울이 없으면 0으로 추정하거나 수치를 비워도 괜찮아요."
    },
    {
      id: "water",
      category: "물",
      icon: "💧",
      color: "#3589d3",
      title: "물을 튼 시간 살펴보기",
      prompt: "양치할 때 물을 튼 시간을 대략 기록해 보세요.",
      unit: "분",
      unitLabel: "물을 튼 시간",
      hint: "정확한 측정이 아니어도 괜찮아요. 같은 방법으로 비교해 보세요."
    },
    {
      id: "move",
      category: "이동",
      icon: "🚲",
      color: "#4f9f57",
      title: "걸은 거리 살펴보기",
      prompt: "오늘 걷거나 자전거로 이동한 거리를 기록해 보세요.",
      unit: "km",
      unitLabel: "걸은 거리",
      hint: "걸음 수나 지도 기록을 보고 대략 환산해도 좋아요."
    },
    {
      id: "energy",
      category: "에너지",
      icon: "💡",
      color: "#d99a22",
      title: "끄고 뽑은 횟수 살펴보기",
      prompt: "사용하지 않을 때 불을 끄거나 플러그를 뽑은 횟수를 세어 보세요.",
      unit: "회",
      unitLabel: "끄거나 뽑은 횟수",
      hint: "횟수를 세기 어려우면 기억나는 장면을 글로 남겨도 좋아요."
    },
    {
      id: "resource",
      category: "자원",
      icon: "♻️",
      color: "#8060b5",
      title: "다시 쓴 물건 살펴보기",
      prompt: "다시 사용했거나 올바르게 분리배출한 물건 수를 기록해 보세요.",
      unit: "개",
      unitLabel: "다시 쓴 물건",
      hint: "물건의 개수를 세기 어렵다면 대표적인 한 가지를 적어도 좋아요."
    }
  ];

  const steps = [
    { id: "predict", number: "01", label: "예상하기", title: "오늘 어떤 변화가 일어날까요?" },
    { id: "observe", number: "02", label: "자료 기록", title: "본 것을 수치와 말로 남겨요" },
    { id: "compare", number: "03", label: "비교하기", title: "어제와 무엇이 달라졌나요?" },
    { id: "conditions", number: "04", label: "조건 살피기", title: "내가 바꿀 수 있는 것과 조건을 나눠요" },
    { id: "reflect", number: "05", label: "성찰하기", title: "다음 실천 목표를 세워요" }
  ];

  const activityStates = [
    { id: "done", label: "직접 실천했어요", shortLabel: "실천" },
    { id: "observed", label: "관찰만 했어요", shortLabel: "관찰" },
    { id: "condition", label: "조건 때문에 어려웠어요", shortLabel: "조건" },
    { id: "none", label: "아직 기록하지 않아요", shortLabel: "미기록" }
  ];

  const visibilityOptions = [
    { id: "private", label: "나만 보기" },
    { id: "teacher", label: "선생님에게 제출" },
    { id: "alias-class", label: "별칭으로 학급 공유" }
  ];

  const updates = [
    {
      date: "2026-08-21",
      label: "교육 개선",
      text: "점수 대신 관찰 자료, 변화 이유, 다음 목표를 기록하는 단계형 흐름으로 바꾸었습니다."
    },
    {
      date: "2026-08-21",
      label: "기록 관리",
      text: "날짜별 수정·삭제, 기간 비교, CSV·JSON 내보내기와 교사 제출용 요약 카드를 추가했습니다."
    },
    {
      date: "2026-08-21",
      label: "접근성",
      text: "빈 상태 안내, 잘못된 수치 안내, 키보드 포커스, 모바일 입력 흐름을 정리했습니다."
    }
  ];

  global.GreenStepData = {
    activities,
    steps,
    activityStates,
    visibilityOptions,
    updates
  };
})(window);
