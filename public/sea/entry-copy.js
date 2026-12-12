const note = '회원가입 없이 · 기록은 같은 브라우저에서 이어져요';
const defaultCopy = {
  eyebrow: '내 해변을 열고, 친구를 초대해요',
  title: ['별빛 아래,', '친구와 쉬어가요'],
  description: ['나만의 해변에서 시작해 초대 링크로 친구를 불러요.', '먼저 종이배 한 척에 오늘의 마음을 담아 보세요.'],
  enterLabel: '달빛별모래 들어가기',
  note,
};

const invitationCopy = {
  meet: {
    eyebrow: '친구가 초대한 해변의 자리예요',
    title: ['초대받은 자리에서,', '잠깐 쉬어가요'],
    description: ['해변에 들어가면 초대받은 자리로 이동해요.', '친구와 만나기로 한 자리에서 잠시 쉬어가요.'],
    enterLabel: '초대받은 자리로 가기',
    note,
  },
  reply: {
    eyebrow: '종이배 답장 초대예요',
    title: ['종이배를 읽고,', '답장을 남겨요'],
    description: ['해변에 들어가면 초대받은 종이배를 열 수 있어요.', '글을 읽고 종이배에 내 답장을 담아 보세요.'],
    enterLabel: '종이배 읽고 답장하기',
    note,
  },
  sled: {
    eyebrow: '친구의 썰매 기록에 도전해요',
    title: ['친구의 썰매 기록에', '도전해 볼까요?'],
    description: ['친구가 남긴 기록을 확인하고 도전할 수 있어요.', '기록 속 썰매와 함께 달려 내 기록을 남겨 보세요.'],
    enterLabel: '썰매 기록에 도전하기',
    note,
  },
  skip: {
    eyebrow: '물수제비 도전 초대예요',
    title: ['물수제비 한 번,', '친구 기록에 도전해요'],
    description: ['해변에 들어가면 친구의 물수제비 기록을 확인해요.', '같은 조건에서 코인을 던져 친구의 기록에 도전해 보세요.'],
    enterLabel: '물수제비 도전하기',
    note,
  },
  hello: {
    eyebrow: '친구가 초대한 해변이에요',
    title: ['같은 해변에서,', '아무 말 없이 쉬어요'],
    description: ['이 링크로 들어온 친구와 같은 해변에서 만날 수 있어요.', '종이배를 띄우거나 나란히 쉬며 시간을 보내세요.'],
    enterLabel: '초대받은 해변 들어가기',
    note,
  },
};

/** Entry copy describes the purpose only; private invitation data stays in its authenticated flow. */
export function getSeaEntryCopy(intent) {
  const kind = intent?.invitationKind;
  const copy = Object.hasOwn(invitationCopy, kind) ? invitationCopy[kind] : defaultCopy;
  return { ...copy, title: [...copy.title], description: [...copy.description] };
}
