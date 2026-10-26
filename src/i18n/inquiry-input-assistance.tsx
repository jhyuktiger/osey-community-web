'use client';

import { LucianIcon } from './lucian-icon';
import type { SiteLocale } from './locales';
import { INQUIRY_INPUT_LIMITS, type InquiryInputField } from '../lib/inquiry-input-limits';
import { useCopyFeedback } from '../components/use-copy-feedback';
import styles from './inquiry-input-assistance.module.css';

const labels: Record<SiteLocale, { unit: string; reached: string; exceeded: string; pasteBlocked: string; recipient: string; channel: string; copy: string; pending: string; success: string; failure: string }> = {
  ko: { unit: '자', reached: '입력 한도에 도달했어요.', exceeded: '입력 한도를 넘었어요. 내용을 줄여주세요.', pasteBlocked: '입력 한도를 넘어 붙여넣지 않았어요. 내용을 줄여주세요.', recipient: '받는 사람', channel: '이 사이트의 안내·콘텐츠 문의 창구입니다.', copy: '이메일 주소 복사', pending: '이메일 주소를 복사하고 있어요.', success: '이메일 주소를 복사했어요.', failure: '복사할 수 없어요. 주소를 선택해 직접 복사하세요.' },
  en: { unit: ' chars', reached: 'Character limit reached.', exceeded: 'Over the limit. Please shorten your text.', pasteBlocked: 'Not pasted: over the character limit. Shorten the text.', recipient: 'To', channel: 'For questions about this site’s guides and content.', copy: 'Copy email address', pending: 'Copying email address…', success: 'Email address copied.', failure: 'Could not copy. Select the address and copy it manually.' },
  'zh-CN': { unit: '字', reached: '已达到输入上限。', exceeded: '已超出输入上限，请缩短内容。', pasteBlocked: '超出字数上限，未粘贴。请缩短内容后重试。', recipient: '收件人', channel: '此邮箱用于咨询本站的指南和内容。', copy: '复制邮箱地址', pending: '正在复制邮箱地址…', success: '邮箱地址已复制。', failure: '无法复制。请选择地址并手动复制。' },
  ja: { unit: '文字', reached: '入力上限に達しました。', exceeded: '入力上限を超えています。内容を短くしてください。', pasteBlocked: '入力上限を超えるため貼り付けていません。内容を短くしてください。', recipient: '宛先', channel: 'このサイトのガイド・コンテンツに関する窓口です。', copy: 'メールアドレスをコピー', pending: 'メールアドレスをコピー中…', success: 'メールアドレスをコピーしました。', failure: 'コピーできません。アドレスを選択して手動でコピーしてください。' },
  es: { unit: ' caracteres', reached: 'Límite de caracteres alcanzado.', exceeded: 'Ha superado el límite. Acorte el texto.', pasteBlocked: 'No se ha pegado: supera el límite. Acorte el texto.', recipient: 'Para', channel: 'Consultas sobre las guías y el contenido de este sitio.', copy: 'Copiar correo electrónico', pending: 'Copiando correo electrónico…', success: 'Correo electrónico copiado.', failure: 'No se pudo copiar. Seleccione la dirección y cópiela manualmente.' },
  id: { unit: ' karakter', reached: 'Batas karakter tercapai.', exceeded: 'Melebihi batas. Mohon persingkat teks.', pasteBlocked: 'Tidak ditempel: melebihi batas karakter. Persingkat teks.', recipient: 'Kepada', channel: 'Untuk pertanyaan tentang panduan dan konten situs ini.', copy: 'Salin alamat email', pending: 'Menyalin alamat email…', success: 'Alamat email disalin.', failure: 'Gagal menyalin. Pilih alamat lalu salin secara manual.' },
  vi: { unit: ' ký tự', reached: 'Đã đạt giới hạn ký tự.', exceeded: 'Đã vượt giới hạn. Vui lòng rút ngắn nội dung.', pasteBlocked: 'Chưa dán vì vượt giới hạn ký tự. Vui lòng rút ngắn nội dung.', recipient: 'Người nhận', channel: 'Địa chỉ liên hệ về bài hướng dẫn và nội dung của trang này.', copy: 'Sao chép địa chỉ email', pending: 'Đang sao chép địa chỉ email…', success: 'Đã sao chép địa chỉ email.', failure: 'Không thể sao chép. Hãy chọn địa chỉ và sao chép thủ công.' },
};

export function InquiryInputFeedback({ locale, field, inputId, value, pasteBlocked }: { locale: SiteLocale; field: InquiryInputField; inputId: string; value: string; pasteBlocked: boolean }) {
  const text = labels[locale];
  const limit = INQUIRY_INPUT_LIMITS[field];
  const format = new Intl.NumberFormat(locale);
  const notice = pasteBlocked ? text.pasteBlocked : value.length > limit ? text.exceeded : value.length === limit ? text.reached : '';
  return <div className={styles.fieldFeedback} data-inquiry-feedback={field}>
    <span className={styles.counter} id={`${inputId}-count`} data-inquiry-count={field}>{format.format(value.length)} / {format.format(limit)}{text.unit}</span>
    <span className={styles.limitNotice} id={`${inputId}-limit`} data-inquiry-limit-feedback={field} role="status" aria-live="polite" aria-atomic="true">{notice}</span>
  </div>;
}

export function InquiryRecipient({ locale, email, ready }: { locale: SiteLocale; email: string; ready: boolean }) {
  const text = labels[locale];
  const { status, pending, copy } = useCopyFeedback();
  const feedback = pending ? text.pending : status === 'success' ? text.success : status === 'error' ? text.failure : '';
  return <div className={styles.recipient}>
    <div className={styles.addressRow}>
      <p className={styles.addressText}><span className={styles.recipientLabel}>{text.recipient}</span><span className={styles.address} data-inquiry-recipient>{email}</span></p>
      <button type="button" className={styles.copyAddress} data-recipient-copy data-copy-status={status} disabled={!ready || pending} aria-busy={pending} aria-label={text.copy} title={text.copy} aria-describedby="inquiry-recipient-copy-feedback" onClick={() => { void copy(email); }}>
        <LucianIcon name="copy" state={status === 'success' ? 'copied' : 'idle'} size={17} />
      </button>
    </div>
    <p className={styles.channel}>{text.channel}</p>
    <p className={styles.copyFeedback} id="inquiry-recipient-copy-feedback" data-recipient-copy-feedback role="status" aria-live="polite" aria-atomic="true">{feedback}</p>
  </div>;
}
