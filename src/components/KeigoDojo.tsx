import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  Send,
  Lock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  Play,
  Square,
  RotateCcw,
} from 'lucide-react';
import type { KeigoScenario } from '../data/keigoScenarios';
import {
  speakJapanese,
  stopSpeaking,
  startKeigoVoiceSession,
  supportsJapaneseRecognition,
  supportsMediaRecording,
  transcribeJapaneseAudio,
  formatVoiceError,
  type KeigoVoiceSession,
  type VoiceErrorInfo,
  type VoiceSessionMode,
} from '../lib/speech';
import { playClick } from '../lib/gameAudio';
import { API_BASE, type KeigoGradeResult, type StudentProfile } from '../lib/api';

interface KeigoDojoProps {
  scenarios: KeigoScenario[];
  lang: 'my' | 'en';
  student: StudentProfile | null;
  onRequireUpgrade: () => void;
  onGameEvent?: (
    type: 'correct' | 'wrong' | 'levelup',
    xp: number,
    questEvent?: 'answer' | 'keigo' | 'vocab',
  ) => void;
}

export interface DetailedKeigoGrade extends KeigoGradeResult {
  passed?: boolean;
  category?: string;
  politeness_en?: string;
  tip_en?: string;
}

const PASS_SCORE_THRESHOLD = 68;
const ZERO_BARS = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const DEFAULT_STARTER_CHIPS = ['失礼いたします', '承知いたしました', '恐れ入りますが'];

const KEIGO_CATEGORY_TABS: ReadonlyArray<{
  id: 'all' | KeigoScenario['sector'];
  my: string;
  en: string;
}> = [
  { id: 'all', my: 'အားလုံး', en: 'All' },
  { id: 'kaigo', my: 'ခိုင်းဂိုး', en: 'Kaigo' },
  { id: 'food_hospitality', my: 'ဧည့်ခံနှင့် စားသောက်ဆိုင်', en: 'Food & Hotel' },
  { id: 'hiring_interview', my: 'အင်တာဗျူး', en: 'Interview' },
];

// ===== STRICT CLIENT-SIDE KEIGO GRADER ENGINE v2 (Parity with Worker) =====

const KEIGO_KANJI_TO_HIRA: ReadonlyArray<readonly [string, string]> = [
  ['大変ご迷惑をおかけし', 'たいへんごめいわくをおかけし'],
  ['心よりお待ち申し上げております', 'こころよりおまちもうしあげております'],
  ['どうぞよろしくお願いいたします', 'どうぞよろしくおねがいいたします'],
  ['お伺いしてもよろしいでしょうか', 'おうかがいしてもよろしいでしょうか'],
  ['確認させていただけますでしょうか', 'かくにんさせていただけますでしょうか'],
  ['少々お待ちいただけますでしょうか', 'しょうしょうおまちいただけますでしょうか'],
  ['ご協力いただけますでしょうか', 'ごきょうりょくいただけますでしょうか'],
  ['ご確認いただけますでしょうか', 'ごかくにんいただけますでしょうか'],
  ['教えていただけますでしょうか', 'おしえていただけますでしょうか'],
  ['無理にお入りいただかなくても', 'むりにおはいりいただかなくても'],
  ['おっしゃってくださいませ', 'おっしゃってくださいませ'],
  ['ご一緒にお探しいたします', 'ごいっしょにおさがしいたします'],
  ['誠にありがとうございました', 'まことにありがとうございました'],
  ['誠にありがとうございます', 'まことにありがとうございます'],
  ['お待ちいただけますでしょうか', 'おまちいただけますでしょうか'],
  ['ご確認いただけますよう', 'ごかくにんいただけますよう'],
  ['ご観察いただけますよう', 'ごかんさついただけますよう'],
  ['ご不安なお気持ちなのですね', 'ごふあんなおきもちなのですね'],
  ['大変申し訳ございません', 'たいへんもうしわけございません'],
  ['誠に申し訳ございません', 'まことにもうしわけございません'],
  ['改善に取り組んでおります', 'かいぜんにとりくんでおります'],
  ['お飲みいただけましたか', 'おのみいただけましたか'],
  ['確認してみましょうか', 'かくにんしてみましょうか'],
  ['異常はございませんが', 'いじょうはございませんが'],
  ['意識ははっきりしており', 'いしきははっきりしており'],
  ['ご縁をいただけた場合', 'ごえんをいただけたばあい'],
  ['お待ちしておりました', 'おまちしておりました'],
  ['申し送りをいたします', 'もうしおくりをいたします'],
  ['申し送りいたします', 'もうしおくりいたします'],
  ['お怪我はございません', 'おけがはございません'],
  ['お預かりいたします', 'おあずかりいたします'],
  ['ご用意しております', 'ごよういしております'],
  ['お寛ぎくださいませ', 'おくつろぎくださいませ'],
  ['少々お待ちくださいませ', 'しょうしょうおまちくださいませ'],
  ['喜んで対応いたします', 'よろこんでたいおういたします'],
  ['お薬でございます', 'おくすりでございます'],
  ['お飲みくださいませ', 'おのみくださいませ'],
  ['ご報告がございます', 'ごほうこくがございます'],
  ['申し訳ございません', 'もうしわけございません'],
  ['ご案内いたします', 'ごあんないいたします'],
  ['お連れいたします', 'おつれいたします'],
  ['お持ちいたします', 'おもちいたします'],
  ['おかけいたします', 'おかけいたします'],
  ['確認いたします', 'かくにんいたします'],
  ['確認いたしました', 'かくにんいたしました'],
  ['確認して参ります', 'かくにんしてまいります'],
  ['確認したうえで', 'かくにんしたうえで'],
  ['承知いたしました', 'しょうちいたしました'],
  ['志望いたしました', 'しぼういたしました'],
  ['失礼いたします', 'しつれいいたします'],
  ['手配いたします', 'てはいいたします'],
  ['測らせていただき', 'はからせていただき'],
  ['ご心配なのですね', 'ごしんぱいなのですね'],
  ['ご一緒に確認', 'ごいっしょにかくにん'],
  ['ご提示くださいませ', 'ごていじくださいませ'],
  ['尊厳と自立支援', 'そんげんとじりつしえん'],
  ['緊急のご報告', 'きんきゅうのごほうこく'],
  ['恐れ入りますが', 'おそれいりますが'],
  ['無理をなさらず', 'むりをなさらず'],
  ['お越しいただき', 'おこしいただき'],
  ['考えております', 'かんがえております'],
  ['目指しております', 'めざしております'],
  ['続けております', 'つづけております'],
  ['召し上がりました', 'めしあがりました'],
  ['召し上がって', 'めしあがって'],
  ['よろしいでしょうか', 'よろしいでしょうか'],
  ['私の長所は', 'わたしのちょうしょは'],
  ['一方、短所は', 'いっぽうたんしょは'],
  ['決して隠さず', 'けっしてかくさず'],
  ['責任を持って', 'せきにんをもって'],
  ['介護福祉士', 'かいごふくしし'],
  ['清拭に変更', 'せいしきにへんこう'],
  ['参りました', 'まいりました'],
  ['参ります', 'まいります'],
  ['と申します', 'ともうします'],
  ['申します', 'もうします'],
  ['申し上げます', 'もうしあげます'],
  ['粘り強く', 'ねばりづよく'],
  ['優先順位', 'ゆうせんじゅんい'],
  ['健康管理', 'けんこうかんり'],
  ['安全第一', 'あんぜんだいいち'],
  ['再発防止', 'さいはつぼうし'],
  ['自己紹介', 'じこしょうかい'],
  ['お昼ご飯', 'おひるごはん'],
  ['お食事', 'おしょくじ'],
  ['ご飯', 'ごはん'],
  ['お昼', 'おひる'],
  ['車椅子', 'くるまいす'],
  ['お迎え', 'おむかえ'],
  ['ご安心', 'ごあんしん'],
  ['お湯', 'おゆ'],
  ['温度', 'おんど'],
  ['足元', 'あしもと'],
  ['具合', 'ぐあい'],
  ['転倒', 'てんとう'],
  ['滑らせ', 'すべらせ'],
  ['怪我', 'けが'],
  ['お父様', 'おとうさま'],
  ['ご家族', 'ごかぞく'],
  ['お茶', 'おちゃ'],
  ['部屋', 'へや'],
  ['隣室', 'りんしつ'],
  ['静か', 'しずか'],
  ['財布', 'さいふ'],
  ['充電器', 'じゅうでんき'],
  ['荷物', 'にもつ'],
  ['朝食', 'ちょうしょく'],
  ['予約', 'よやく'],
  ['領収書', 'りょうしゅうしょ'],
  ['会社名', 'かいしゃめい'],
  ['調理場', 'ちょうりば'],
  ['料理', 'りょうり'],
  ['定食', 'ていしょく'],
  ['小麦', 'こむぎ'],
  ['海老', 'えび'],
  ['微熱', 'びねつ'],
  ['軟便', 'なんべん'],
  ['報告済み', 'ほうこくずみ'],
  ['報告', 'ほうこく'],
  ['検温', 'けんおん'],
  ['体温', 'たいおん'],
  ['血圧', 'けつあつ'],
  ['水分', 'すいぶん'],
  ['脱水', 'だっすい'],
  ['夜勤', 'やきん'],
  ['日勤', 'にっきん'],
  ['看護師', 'かんごし'],
  ['消毒', 'しょうどく'],
  ['感染', 'かんせん'],
  ['お菓子', 'おかし'],
  ['嚥下', 'えんげ'],
  ['動かさず', 'うごかさず'],
  ['直ちに', 'ただちに'],
  ['至急', 'しきゅう'],
  ['報連相', 'ほうれんそう'],
  ['相談', 'そうだん'],
  ['傾聴', 'けいちょう'],
  ['貴施設', 'きしせつ'],
  ['御社', 'おんしゃ'],
  ['貴社', 'きしゃ'],
  ['成長', 'せいちょう'],
  ['幸いです', 'さいわいです'],
  ['ご一緒に', 'ごいっしょに'],
  ['利用者', 'りようしゃ'],
  ['施設', 'しせつ'],
  ['介護', 'かいご'],
  ['日本', 'にほん'],
  ['仕事', 'しごと'],
  ['笑顔', 'えがお'],
  ['先輩', 'せんぱい'],
  ['上司', 'じょうし'],
  ['謝罪', 'しゃざい'],
  ['入社', 'にゅうしゃ'],
  ['予習', 'よしゅう'],
  ['準備', 'じゅんび'],
  ['確認', 'かくにん'],
  ['失礼', 'しつれい'],
  ['無理', 'むり'],
  ['安心', 'あんしん'],
  ['心配', 'しんぱい'],
  ['不安', 'ふあん'],
  ['迷惑', 'めいわく'],
  ['佐藤', 'さとう'],
  ['高橋', 'たかはし'],
  ['山田', 'やまだ'],
  ['鈴木', 'すずき'],
  ['田中', 'たなか'],
  ['木村', 'きむら'],
  ['中村', 'なかむら'],
  ['伊藤', 'いとう'],
  ['渡辺', 'わたなべ'],
  ['林', 'はやし'],
  ['森', 'もり'],
  ['吉田', 'よしだ'],
  ['加藤', 'かとう'],
  ['山本', 'やまもと'],
  ['井上', 'いのうえ'],
  ['藤田', 'ふじた'],
  ['様', 'さま'],
];

const KEIGO_MARKER_SYNONYMS: Record<string, string[]> = {
  '失礼いたします': ['しつれいします', 'しつれいいたします'],
  '参りました': ['まいりました', 'うかがいました'],
  'お連れいたします': ['おつれいたします', 'おつれします', 'ごあんないいたします', 'ごあんないします'],
  '確認いたしました': ['かくにんいたしました', 'かくにんしました', 'かくにんいたします'],
  '確認いたします': ['かくにんいたします', 'かくにんします'],
  '確認して参ります': ['かくにんしてまいります', 'かくにんしてきます', 'かくにんいたします'],
  '確認したうえで': ['かくにんしたうえで', 'かくにんしてから', 'かくにんいたしまして'],
  'おかけいたします': ['おかけいたします', 'おかけします'],
  'おっしゃってくださいませ': ['おっしゃってください', 'おしえてください', 'おしらせください'],
  '恐れ入りますが': ['おそれいりますが', 'もうしわけございませんが'],
  'ご報告がございます': ['ごほうこくがございます', 'ごほうこくがあります', 'ほうこくいたします', 'ごほうこくいたします'],
  'お怪我はございません': ['おけがはございません', 'けがはありません', 'けがはございません'],
  'ご確認いただけますでしょうか': ['ごかくにんいただけますでしょうか', 'かくにんしていただけますか', 'ごかくにんおねがいできますか', 'ごかくにんおねがいいたします'],
  'ご確認いただけますよう': ['ごかくにんいただけますよう', 'ごかくにんおねがいいたします', 'ごかくにんいただけますでしょうか'],
  'ご心配なのですね': ['ごしんぱいなのですね', 'ごしんぱいですね', 'ごふあんなのですね'],
  'もしよろしければ': ['もしよろしければ', 'よろしければ', 'よろしかったら'],
  '召し上がって': ['めしあがって', 'めしあがり', 'おのみになって'],
  '召し上がりました': ['めしあがりました', 'たべられました'],
  'お越しいただき': ['おこしいただき', 'ごらいてんいただき', 'おこしくださり'],
  'ご案内いたします': ['ごあんないいたします', 'ごあんないします'],
  '申し送りいたします': ['もうしおくりいたします', 'もうしおくりします', 'もうしおくりをいたします'],
  '申し送りをいたします': ['もうしおくりをいたします', 'もうしおくりいたします', 'もうしおくりします'],
  'かしこまりました': ['かしこまりました', 'しょうちいたしました', 'しょうちしました'],
  '承知いたしました': ['しょうちいたしました', 'かしこまりました', 'しょうちしました'],
  '大変申し訳ございません': ['たいへんもうしわけございません', 'まことにもうしわけございません', 'もうしわけございません', 'もうしわけありません'],
  '誠に申し訳ございません': ['まことにもうしわけございません', 'たいへんもうしわけございません', 'もうしわけございません', 'もうしわけありません'],
  '申し訳ございません': ['もうしわけございません', 'もうしわけありません'],
  'お持ちいたします': ['おもちいたします', 'おもちします'],
  '少々お待ちいただけますでしょうか': ['しょうしょうおまちいただけますでしょうか', 'しょうしょうおまちくださいませ', 'しょうしょうおまちください', 'おまちいただけますでしょうか'],
  '少々お待ちくださいませ': ['しょうしょうおまちくださいませ', 'しょうしょうおまちください', 'おまちいただけますでしょうか'],
  'お待ちいただけますでしょうか': ['おまちいただけますでしょうか', 'しょうしょうおまちください', 'おまちくださいませ'],
  'お待ちしておりました': ['おまちしておりました', 'おまちしていました'],
  'ご用意しております': ['ごよういしております', 'ごよういしています', 'じゅんびしております'],
  'お寛ぎくださいませ': ['おくつろぎくださいませ', 'おくつろぎください', 'おやすみくださいませ'],
  '誠にありがとうございます': ['まことにありがとうございます', 'ありがとうございます'],
  '誠にありがとうございました': ['まことにありがとうございました', 'ありがとうございました'],
  '貴施設': ['きしせつ', 'おんしゃ', 'きしゃ'],
  '御社': ['おんしゃ', 'きしゃ', 'きしせつ'],
  '志望いたしました': ['しぼういたしました', 'しぼうしました', 'おうぼいたしました'],
  '考えております': ['かんがえております', 'かんがえています', 'おもっております'],
  '目指しております': ['めざしております', 'めざしています'],
  'お預かりいたします': ['おあずかりいたします', 'おあずかりします'],
  'お伺いしてもよろしいでしょうか': ['おうかがいしてもよろしいでしょうか', 'おうかがいしてもいいですか', 'しつもんしてもよろしいでしょうか'],
  '教えていただけますでしょうか': ['おしえていただけますでしょうか', 'おしえていただけますか'],
  'どうぞよろしくお願いいたします': ['どうぞよろしくおねがいいたします', 'よろしくおねがいいたします', 'よろしくおねがいします'],
  '手配いたします': ['てはいいたします', 'てはいします'],
};

const ENGLISH_BLOCKLIST = new Set([
  'hello', 'hey', 'test', 'testing', 'asdf', 'qwerty', 'good', 'morning',
  'afternoon', 'evening', 'night', 'sorry', 'please', 'thank', 'thanks', 'yes',
  'ok', 'okay', 'what', 'why', 'how', 'are', 'you', 'the', 'and', 'for',
  'with', 'this', 'that', 'have', 'from', 'help', 'wrong', 'correct', 'speak',
  'sound', 'error', 'check', 'japan', 'japanese', 'name', 'can', 'not', 'dont',
  'lol', 'abc', 'xyz', 'foo', 'bar', 'baz', 'fine', 'welcome', 'water', 'food',
]);

const SINGLE_WORD_ENGLISH_BLOCKLIST = new Set(['no', 'hi', 'go', 'me', 'so', 'to', 'do', 'he', 'we', 'be']);

const ROMAJI_TABLE: Record<string, string> = {
  sha: 'しゃ', shi: 'し', shu: 'しゅ', sho: 'しょ',
  cha: 'ちゃ', chi: 'ち', chu: 'ちゅ', cho: 'ちょ', tsu: 'つ',
  kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ', gya: 'ぎゃ', gyu: 'ぎゅ', gyo: 'ぎょ',
  nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ', hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ',
  bya: 'びゃ', byu: 'びゅ', byo: 'びょ', pya: 'ぴゃ', pyu: 'ぴゅ', pyo: 'ぴょ',
  mya: 'みゃ', myu: 'みゅ', myo: 'みょ', rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ',
  ja: 'じゃ', ji: 'じ', ju: 'じゅ', jo: 'じょ',
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
  ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
  sa: 'さ', si: 'し', su: 'す', se: 'せ', so: 'そ',
  za: 'ざ', zi: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
  ta: 'た', ti: 'ち', tu: 'つ', te: 'て', to: 'と',
  da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど',
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
  ha: 'は', hi: 'ひ', fu: 'ふ', hu: 'ふ', he: 'へ', ho: 'ほ',
  ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
  pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
  ya: 'や', yu: 'ゆ', yo: 'よ',
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
  wa: 'わ', wo: 'を',
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
};

function tryStrictRomajiToHiragana(raw: string): string | null {
  const lower = String(raw || '').toLowerCase().trim();
  const words = lower.split(/[\s.,!?;:'"()\-_/]+/).filter(Boolean);
  if (words.length === 0) return null;
  if (words.length === 1 && SINGLE_WORD_ENGLISH_BLOCKLIST.has(words[0])) return null;
  for (const w of words) {
    if (ENGLISH_BLOCKLIST.has(w)) return null;
  }
  const lettersOnly = lower.replace(/[^a-z]/g, '');
  if (lettersOnly.length < 2) return null;
  if (/[lvqxc]/.test(lettersOnly.replace(/ch/g, ''))) return null;

  const outWords: string[] = [];
  for (const word of words) {
    if (/^[0-9]+$/.test(word)) continue;
    let i = 0;
    let hira = '';
    while (i < word.length) {
      const ch = word[i];
      if (!/[a-z]/.test(ch)) return null;
      if (
        (i + 1 < word.length && ch === word[i + 1] && 'kstpgzdbc'.includes(ch)) ||
        (ch === 't' && word[i + 1] === 'c' && word[i + 2] === 'h')
      ) {
        hira += 'っ';
        i += 1;
        continue;
      }
      if (ch === 'm' && i + 1 < word.length && 'bpm'.includes(word[i + 1])) {
        hira += 'ん';
        i += 1;
        continue;
      }
      const tri = word.slice(i, i + 3);
      if (tri.length === 3 && ROMAJI_TABLE[tri]) {
        hira += ROMAJI_TABLE[tri];
        i += 3;
        continue;
      }
      const bi = word.slice(i, i + 2);
      if (bi.length === 2 && ROMAJI_TABLE[bi]) {
        hira += ROMAJI_TABLE[bi];
        i += 2;
        continue;
      }
      if (ch === 'n') {
        const next = word[i + 1] || '';
        if (!next || !'aiueoy'.includes(next)) {
          hira += 'ん';
          i += 1;
          continue;
        }
      }
      if (ROMAJI_TABLE[ch]) {
        hira += ROMAJI_TABLE[ch];
        i += 1;
        continue;
      }
      return null;
    }
    outWords.push(hira);
  }
  const joined = outWords.join('');
  return joined.length >= 2 ? joined : null;
}

function kataToHira(str: string): string {
  return String(str || '').replace(/[\u30A1-\u30F6]/g, (c) =>
    String.fromCharCode(c.charCodeAt(0) - 0x60),
  );
}

function stripPunct(str: string): string {
  return String(str || '').replace(/[\s。、，．,.!！?？「」『』（）()・ー\-〜~]/g, '');
}

function toCanonicalHiragana(str: string): string {
  let s = kataToHira(String(str || ''));
  for (const [kanji, hira] of KEIGO_KANJI_TO_HIRA) {
    if (s.includes(kanji)) {
      s = s.split(kanji).join(hira);
    }
  }
  return stripPunct(s);
}

function extractScenarioStems(modelAnswerJa: string, promptJa: string): string[] {
  const genericSkip = new Set([
    'いたします', 'ございます', 'おります', 'ください', 'くださいませ', 'ありがとう',
    'すみません', 'よろしく', 'おねがい', 'お願い', 'はい', 'です', 'ます', 'ました',
    'でしょうか', 'ですね', 'ので', 'から', 'ため', 'こと', 'もの', 'よう',
    'ただいま', 'まず', 'また', 'もし', 'すぐ', '少し', '今日', '本日', '私', '私ども',
  ]);
  const stems = new Set<string>();
  for (const src of [String(modelAnswerJa || ''), String(promptJa || '')]) {
    const matches =
      src.match(/[おご][\u4E00-\u9FFF][\u3040-\u309F]?[\u4E00-\u9FFF]*|[\u4E00-\u9FFF]{2,}|[\u30A0-\u30FF]{2,}/g) || [];
    for (const m of matches) {
      if (genericSkip.has(m)) continue;
      stems.add(m);
      const canon = toCanonicalHiragana(m);
      if (canon.length >= 2 && !genericSkip.has(canon)) stems.add(canon);
    }
  }
  return Array.from(stems);
}

function stripGenericPoliteForSim(str: string): string {
  return stripPunct(str).replace(
    /(いたします|いたしました|いたしましょう|ございます|ございました|おります|ください|くださいませ|でしょうか|でしょう|ましょう|ました|ません|ます|でした|ですね|です|よろしくおねがいします|ありがとうございます|すみません)/g,
    '',
  );
}

function bigramSimilarity(a: string, b: string): number {
  const s1 = stripGenericPoliteForSim(a);
  const s2 = stripGenericPoliteForSim(b);
  if (s1.length < 4 || s2.length < 4) return 0;
  const set1 = new Set<string>();
  for (let i = 0; i < s1.length - 1; i++) set1.add(s1.slice(i, i + 2));
  const set2 = new Set<string>();
  for (let i = 0; i < s2.length - 1; i++) set2.add(s2.slice(i, i + 2));
  let hits = 0;
  for (const bg of set1) {
    if (set2.has(bg)) hits++;
  }
  return hits / Math.max(1, Math.min(set1.size, set2.size));
}

export function gradeKeigoLocally(params: {
  user_response_ja: string;
  required_markers: string[];
  model_answer_ja: string;
  prompt_ja?: string;
  model_answer_reading?: string;
}): DetailedKeigoGrade {
  const raw = String(params.user_response_ja || '').trim();
  const markers = (params.required_markers || []).filter(Boolean);
  const modelAnswerJa = String(params.model_answer_ja || '');
  const promptJa = String(params.prompt_ja || '');
  const modelReading = String(params.model_answer_reading || '');
  const samplePreview = modelAnswerJa
    ? modelAnswerJa.slice(0, 72) + (modelAnswerJa.length > 72 ? '...' : '')
    : '';

  if (!raw || stripPunct(raw).length === 0) {
    return {
      score: 0,
      passed: false,
      category: 'empty',
      level: 'No Answer',
      politeness_my: 'ဂျပန်စာ သို့မဟုတ် အသံဖြင့် ဖြေဆိုချက် ထည့်သွင်းပေးပါ။',
      politeness_en: 'Please speak or type your Japanese Keigo reply first.',
      matched_markers: [],
      missing_markers: markers,
      tip_my: 'အောက်ပါ စံပြ Keigo အဖြေကို နားထောင်ပြီး ယဉ်ကျေးစွာ ပြန်လည်ဖြေဆိုကြည့်ပါ။',
      tip_en: 'Listen to the model Keigo answer below and practice speaking or typing a polite reply.',
      graded_by: 'rubric-engine-v2',
    };
  }

  const jpMatches = raw.match(/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/g) || [];
  const myMatches = raw.match(/[\u1000-\u109F]/g) || [];
  const allowedLatin = /\b(?:N[1-5]|SSW|JFT|Basic|ml|TV|HR|CEO|AM|PM|2F|1F|3F)\b/gi;
  const latinLeftover = raw.replace(allowedLatin, '').match(/[A-Za-z]/g) || [];

  let workingText = raw;
  let convertedFromRomaji = false;

  if (jpMatches.length === 0) {
    if (myMatches.length > 0) {
      return {
        score: 5,
        passed: false,
        category: 'non_japanese',
        level: 'Not Japanese (Invalid)',
        politeness_my: 'မြန်မာစာဖြင့် ဖြေဆိုထားပါသည်။ ဤလေ့ကျင့်ခန်းတွင် ဂျပန်ဘာသာ ယဉ်ကျေးစကား (Keigo) ဖြင့်သာ ဖြေဆိုရပါမည်။',
        politeness_en: 'Burmese text was entered. This speaking dojo requires a polite Japanese (Keigo) response.',
        matched_markers: [],
        missing_markers: markers,
        tip_my: `လိုအပ်သော ဂျပန် Keigo စကားစုများ - ${markers.join(' / ') || '失礼いたします / 承知いたしました'}။ စံပြအဖြေကို နားထောင်ပြီး ဂျပန်လို ဖြေဆိုပါ။`,
        tip_en: `Expected Japanese Keigo phrases: ${markers.join(' / ') || '失礼いたします / 承知いたしました'}. Listen to the model answer and reply in Japanese.`,
        graded_by: 'rubric-engine-v2',
      };
    }

    const romajiConverted = tryStrictRomajiToHiragana(raw);
    if (!romajiConverted) {
      return {
        score: 0,
        passed: false,
        category: 'non_japanese',
        level: 'Not Japanese (Invalid)',
        politeness_my: 'ဂျပန်ဘာသာစကား မဟုတ်သော စာသား (အင်္ဂလိပ်စာ သို့မဟုတ် အဓိပ္ပာယ်မရှိသောစာလုံး) ဖြစ်နေပါသည်။ ဂျပန် Keigo ဖြင့် မှန်ကန်စွာ ဖြေဆိုပါ။',
        politeness_en: 'Invalid response: English, numbers, or gibberish cannot pass a Japanese Keigo interview.',
        matched_markers: [],
        missing_markers: markers,
        tip_my: `ဂျပန်လို ယဉ်ကျေးစွာ ဖြေဆိုရန် လိုအပ်သော စကားစုများ - ${markers.join(' / ') || '失礼いたします'}။${samplePreview ? ` ဥပမာ - ${samplePreview}` : ''}`,
        tip_en: `Speak or write polite Japanese including: ${markers.join(' / ') || '失礼いたします'}.`,
        graded_by: 'rubric-engine-v2',
      };
    }
    workingText = romajiConverted;
    convertedFromRomaji = true;
  } else {
    const foreignCount = latinLeftover.length + myMatches.length;
    const jpRatio = jpMatches.length / Math.max(1, jpMatches.length + foreignCount);
    if (jpRatio < 0.65) {
      return {
        score: 14,
        passed: false,
        category: 'non_japanese',
        level: 'Mixed Non-Japanese (Fail)',
        politeness_my: 'ဂျပန်စာမဟုတ်သော စကားလုံးများ အများအပြားရောနှောနေပါသည်။ ဂျပန်ဘာသာ Keigo ဝါကျအပြည့်အစုံဖြင့်သာ ဖြေဆိုပါ။',
        politeness_en: 'Too many non-Japanese/English characters mixed in. Reply completely in polite Japanese Keigo.',
        matched_markers: [],
        missing_markers: markers,
        tip_my: `လိုအပ်သော Keigo စကားစုများ - ${markers.join(' / ')}။`,
        tip_en: `Use full polite Japanese with key markers: ${markers.join(' / ')}.`,
        graded_by: 'rubric-engine-v2',
      };
    }
  }

  const jpOnly = (workingText.match(/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/g) || []).join('');
  const jpLen = jpOnly.length;
  const uniqueJpChars = new Set(jpOnly.split('')).size;

  if ((jpLen >= 5 && uniqueJpChars <= 2) || /(.{1,3})\1{3,}/.test(jpOnly)) {
    return {
      score: 10,
      passed: false,
      category: 'spam',
      level: 'Invalid / Repeated Text',
      politeness_my: 'ထပ်တလဲလဲရိုက်ထားသော အဓိပ္ပာယ်မရှိသည့် ဂျပန်စာလုံးများ ဖြစ်နေပါသည်။ အခြေအနေနှင့်ကိုက်ညီသော Keigo ဝါကျဖြင့် ဖြေဆိုပါ။',
      politeness_en: 'Repeated/nonsense Japanese characters detected. Please provide a genuine polite Keigo sentence.',
      matched_markers: [],
      missing_markers: markers,
      tip_my: `လိုအပ်သော Keigo စကားစုများ - ${markers.join(' / ')}။`,
      tip_en: `Include real workplace Keigo phrases such as: ${markers.join(' / ')}.`,
      graded_by: 'rubric-engine-v2',
    };
  }

  const canonicalUser = toCanonicalHiragana(workingText);
  const canonicalModel = modelReading
    ? stripPunct(kataToHira(modelReading))
    : toCanonicalHiragana(modelAnswerJa);

  const rudeTerms = [
    'お前', 'てめえ', 'うるさい', 'だまれ', '黙れ',
    'バカ', 'アホ', '知らん', 'ムリ', '無理だ',
    '嫌だ', '食う',
    '帰れませんよ', '帰れないよ', 'ダメです', '無理です',
  ];
  const casualExactOrBoundary = [
    /(?:^|[、。\s!！?？])(うん|ううん|いいよ|わかった|分かった|ごめん|じゃね|バイバイ|やばい|ヤバい|マジ|ちがう|違う|知らない|しらん|やめて|行こう|いこう|待って|まって|食べて|たべて|飲んで|のんで|座って|すわって|だめ|ダメ|やだ|いやだ|ばか|あほ|くう|くそ|おまえ|あんた)(?=$|[、。\s!！?？ねよぞさだ])/g,
    /(だよ|だね|だぜ|だぞ|じゃん|っす|なのよ|ってば|しろ|行け|ないよ|あるよ|いるよ|するよ|だよな|かな)(?=$|[、。\s!！?？])/g,
  ];

  const foundRude: string[] = [];
  for (const term of rudeTerms) {
    if (workingText.includes(term)) foundRude.push(term);
  }
  const foundCasual: string[] = [];
  for (const re of casualExactOrBoundary) {
    const ms = workingText.match(re) || [];
    for (const m of ms) {
      const cleaned = stripPunct(m);
      if (cleaned && !foundCasual.includes(cleaned)) foundCasual.push(cleaned);
    }
  }

  const highKeigoPatterns = [
    'いたします', 'いたしましょう', 'いたしました', 'ございます', 'ございました',
    'おります', 'おりました', '参りました', 'まいりました', '参ります', 'まいります',
    '申し上げます', 'もうしあげます', '申します', 'もうします',
    '恐れ入ります', 'おそれいります', '申し訳', 'もうしわけ',
    '承知', 'しょうち', 'かしこまりました', 'くださいませ', 'いらっしゃい',
    '召し上が', 'めしあが', 'お伺い', 'おうかがい', 'お預かり', 'おあずかり',
    'ご案内', 'ごあんない', 'お連れ', 'おつれ', 'お持ち', 'おもち',
    'お待ち', 'おまち', 'お越し', 'おこし', 'いただけますでしょうか',
    'よろしいでしょうか', 'いかがでしょうか', 'させて', '幸いです', 'さいわいです',
    '貴施設', 'きしせつ', '御社', 'おんしゃ', '失礼いたします', 'しつれいいたします',
    'おっしゃって', 'ご安心', 'ごあんしん', 'お掛け', 'おかけ',
    'お探し', 'おさがし', 'お飲み', 'おのみ', 'お寛ぎ', 'おくつろぎ',
  ];
  const standardPolitePatterns = [
    'ます', 'ました', 'ません', 'ましょう', 'です', 'でした', 'でしょうか', 'ください',
  ];

  const highKeigoHits = highKeigoPatterns.filter(
    (p) => workingText.includes(p) || canonicalUser.includes(toCanonicalHiragana(p)),
  );
  const standardPoliteHits = standardPolitePatterns.filter(
    (p) => workingText.includes(p) || canonicalUser.includes(p),
  );
  const hasAnyPoliteness = highKeigoHits.length > 0 || standardPoliteHits.length > 0;

  if ((foundRude.length > 0 || foundCasual.length > 0) && highKeigoHits.length === 0) {
    const flagged = [...foundRude, ...foundCasual].slice(0, 3);
    const rudeScore = Math.max(8, Math.min(26, 20 - foundRude.length * 6 - foundCasual.length * 4));
    return {
      score: rudeScore,
      passed: false,
      category: 'rude_casual',
      level: 'Too Casual / Rude (Fail)',
      politeness_my: `သူငယ်ချင်းပြောစကား/ရိုင်းစိုင်းသောအသုံးအနှုန်း (${flagged.join(' / ')}) ပါဝင်နေပါသည်။ ဂျပန်လုပ်ငန်းခွင်နှင့် အင်တာဗျူးတွင် လုံးဝအသုံးမပြုရပါ။`,
      politeness_en: `Casual or impolite speech (${flagged.join(' / ')}) detected. Tameguchi is unacceptable in Japanese SSW workplaces and interviews.`,
      matched_markers: [],
      missing_markers: markers,
      tip_my: `です/ます နှင့် Keigo (${markers.slice(0, 3).join(' / ') || '失礼いたします / 承知いたしました'}) ဖြင့် ယဉ်ကျေးစွာ ပြန်လည်ဖြေဆိုပါ။`,
      tip_en: `Replace casual phrases with polite Keigo such as: ${markers.slice(0, 3).join(' / ') || '失礼いたします / 承知いたしました'}.`,
      graded_by: 'rubric-engine-v2',
    };
  }

  const matchedMarkers: string[] = [];
  const missingMarkers: string[] = [];
  let markerCreditSum = 0;

  for (const m of markers) {
    const canonMarker = toCanonicalHiragana(m);
    if (workingText.includes(m) || (canonMarker.length >= 2 && canonicalUser.includes(canonMarker))) {
      matchedMarkers.push(m);
      markerCreditSum += 1.0;
      continue;
    }
    const syns = KEIGO_MARKER_SYNONYMS[m] || [];
    if (syns.some((syn) => canonicalUser.includes(stripPunct(syn)))) {
      matchedMarkers.push(m);
      markerCreditSum += 0.85;
      continue;
    }
    missingMarkers.push(m);
  }

  const stems = extractScenarioStems(modelAnswerJa, promptJa);
  let stemHits = 0;
  for (const st of stems) {
    if (workingText.includes(st) || canonicalUser.includes(st)) stemHits++;
  }
  const uniqueStemTarget = Math.max(3, Math.min(8, Math.ceil(stems.length / 2)));
  const stemRatio = Math.min(1, stemHits / uniqueStemTarget);
  const bgSim = bigramSimilarity(canonicalUser, canonicalModel);

  const minimalPoliteAcks = [
    'はい', 'わかりました', '分かりました', 'すみません', 'ありがとうございます',
    'ありがとうございました', 'しつれいします', '失礼します', 'しょうちしました',
    '承知しました', 'かしこまりました', 'だいじょうぶです', '大丈夫です', 'よろしくおねがいします',
  ];
  const isMinimalPoliteAck = minimalPoliteAcks.some(
    (ack) =>
      canonicalUser === toCanonicalHiragana(ack) ||
      (jpLen <= 10 && canonicalUser.includes(toCanonicalHiragana(ack))),
  );

  if (jpLen <= 4 && !isMinimalPoliteAck && matchedMarkers.length === 0) {
    return {
      score: 12,
      passed: false,
      category: 'too_short',
      level: 'Too Short / Incomplete',
      politeness_my: 'ဖြေဆိုချက် အလွန်တိုတောင်းပြီး ယဉ်ကျေးသော Keigo ဝါကျ မဖြစ်သေးပါ။',
      politeness_en: 'Response is far too short and lacks polite Japanese Keigo.',
      matched_markers: [],
      missing_markers: markers,
      tip_my: `အခြေအနေနှင့်ကိုက်ညီသော Keigo စကားစုများ (${markers.join(' / ')}) ထည့်သွင်း၍ ဝါကျအပြည့်အစုံ ဖြေဆိုပါ။`,
      tip_en: `Write or speak a full polite sentence using: ${markers.join(' / ')}.`,
      graded_by: 'rubric-engine-v2',
    };
  }

  if (isMinimalPoliteAck && jpLen <= 10 && matchedMarkers.length === 0 && stemHits === 0) {
    const partialScore = jpLen <= 3 ? 40 : 48;
    return {
      score: partialScore,
      passed: false,
      category: 'partial_polite',
      level: 'Too Brief (Needs Keigo)',
      politeness_my: 'အခြေခံတုံ့ပြန်မှု ယဉ်ကျေးသော်လည်း အလွန်တိုတောင်းနေပြီး အခြေအနေအတွက် လိုအပ်သော Keigo စကားစုများ မပါဝင်သေးပါ။',
      politeness_en: 'Basic polite acknowledgement, but far too brief — missing key workplace Keigo and response details for this scenario.',
      matched_markers: [],
      missing_markers: markers,
      tip_my: `ဤအခြေအနေတွင် ပါဝင်သင့်သော Keigo စကားစုများ - ${markers.join(' / ')}။ စံပြအဖြေကို နားထောင်ပြီး ဝါကျအပြည့်အစုံ ပြန်ပြောကြည့်ပါ။`,
      tip_en: `Add the key Keigo phrases for this situation: ${markers.join(' / ')}. Listen to the model answer and expand into a full polite reply.`,
      graded_by: 'rubric-engine-v2',
    };
  }

  if (!hasAnyPoliteness && matchedMarkers.length === 0) {
    return {
      score: 22,
      passed: false,
      category: 'rude_casual',
      level: 'No Politeness (Fail)',
      politeness_my: 'ယဉ်ကျေးသောအဆုံးသတ် (です/ます သို့မဟုတ် いたします/ございます) လုံးဝမပါဝင်ပါ။ ဂျပန်လုပ်ငန်းခွင်တွင် ရိုးရိုးစကားဖြင့် မဖြေဆိုရပါ။',
      politeness_en: 'No polite endings (です/ます or Keigo forms like いたします/ございます) were found. Plain casual speech will fail SSW interviews.',
      matched_markers: [],
      missing_markers: markers,
      tip_my: `အနည်းဆုံး です/ます နှင့် အဓိက Keigo စကားစုများ (${markers.join(' / ')}) ကို ထည့်သွင်းဖြေဆိုပါ။`,
      tip_en: `Rewrite using polite Keigo endings and scenario markers: ${markers.join(' / ')}.`,
      graded_by: 'rubric-engine-v2',
    };
  }

  if (matchedMarkers.length === 0 && stemHits === 0 && bgSim < 0.14) {
    return {
      score: 24,
      passed: false,
      category: 'off_topic',
      level: 'Off-Topic Response (Fail)',
      politeness_my: 'ဂျပန်စကားဖြစ်သော်လည်း ယခုမေးခွန်း/အခြေအနေနှင့် မသက်ဆိုင်သော အဖြေဖြစ်နေပါသည်။ မေးခွန်းကို ပြန်ဖတ်ပြီး သက်ဆိုင်ရာ Keigo ဖြင့် ဖြေဆိုပါ။',
      politeness_en: 'Your Japanese response does not address this specific interview/workplace scenario.',
      matched_markers: [],
      missing_markers: markers,
      tip_my: `ယခုအခြေအနေအတွက် လိုအပ်သော စကားစုများ - ${markers.join(' / ')}။`,
      tip_en: `Address the interviewer's prompt directly using phrases like: ${markers.join(' / ')}.`,
      graded_by: 'rubric-engine-v2',
    };
  }

  const politeBase = hasAnyPoliteness ? 22 : 0;
  const markerRatio = markers.length > 0 ? Math.min(1, markerCreditSum / markers.length) : 0;
  const markerPoints = Math.round(markerRatio * 42);
  const relevancePoints = Math.min(16, Math.round(stemRatio * 12 + Math.min(1, bgSim * 2.2) * 8));
  const highKeigoPts = Math.min(10, highKeigoHits.length * 3);
  const stdPolitePts = Math.min(4, standardPoliteHits.length * 2);
  const keigoPoints = Math.min(14, highKeigoPts + stdPolitePts);
  const lengthPoints = jpLen >= 35 ? 6 : jpLen >= 22 ? 4 : jpLen >= 12 ? 3 : jpLen >= 8 ? 1 : 0;

  let score = politeBase + markerPoints + relevancePoints + keigoPoints + lengthPoints;

  if (jpLen < 12) {
    score = Math.min(score, 50);
  } else if (jpLen < 18 && matchedMarkers.length < 2) {
    score = Math.min(score, 58);
  }
  if (matchedMarkers.length === 0 && stemHits < 3) {
    score = Math.min(score, 56);
  }
  if (foundRude.length > 0) {
    score = Math.min(score - 25, 25);
  } else if (foundCasual.length > 0) {
    score = Math.min(score - 16, 58);
  }

  score = Math.max(10, Math.min(100, Math.round(score)));
  const passed = score >= PASS_SCORE_THRESHOLD;

  let category = 'needs_keigo';
  let level = 'Needs Keigo Polish';
  let politeness_my =
    'ယဉ်ကျေးမှုအခြေခံရှိသော်လည်း ဂျပန်လုပ်ငန်းခွင် SSW အောင်မှတ် (68+) ရရှိရန် အဓိက Keigo စကားစုနှင့် အကြောင်းအရာ ပိုမိုပြည့်စုံရန် လိုအပ်ပါသည်။';
  let politeness_en =
    'Partial polite attempt, but not yet SSW pass level (68+). Expand your response with the missing workplace Keigo markers.';

  if (score >= 85) {
    category = 'interview_ready';
    level = 'Interview Ready (SSW Pass)';
    politeness_my =
      'အလွန်ကောင်းမွန်ပါသည်။ ဂျပန်လုပ်ငန်းခွင်နှင့် SSW အင်တာဗျူးတွင် ယုံကြည်စိတ်ချစွာ အသုံးပြုနိုင်သော ယဉ်ကျေးသည့် Keigo အဆင့်ဖြစ်ပါသည်။';
    politeness_en =
      'Excellent! Professional, interview-ready Japanese Keigo with strong scenario relevance and politeness.';
  } else if (score >= PASS_SCORE_THRESHOLD) {
    category = 'polite_pass';
    level = 'Polite Keigo (Pass)';
    politeness_my =
      'ကောင်းမွန်ပါသည်။ ယဉ်ကျေးသော Keigo ဖြင့် အခြေအနေနှင့်ကိုက်ညီအောင် ဖြေဆိုနိုင်ပါသည်။ ကျန်ရှိသော စကားစုအချို့ထပ်ဖြည့်ပါက အမှတ်ပြည့်ရရှိပါမည်။';
    politeness_en =
      'Good job! Polite and context-appropriate Keigo (Passed). Adding the remaining key markers will make it top-tier.';
  } else if (foundCasual.length > 0 || foundRude.length > 0) {
    category = 'rude_casual';
    level = 'Casual Mix (Needs Fix)';
    politeness_my = `ယဉ်ကျေးစကားအချို့ပါသော်လည်း သာမန်စကား (${[...foundRude, ...foundCasual].slice(0, 2).join(' / ')}) ရောနှောနေပါသည်။ အစအဆုံး Keigo ဖြင့်သာ ပြောဆိုပါ။`;
    politeness_en = `Mixed casual phrasing (${[...foundRude, ...foundCasual].slice(0, 2).join(' / ')}) detected inside your reply. Keep the entire response in polite Keigo.`;
  } else if (jpLen < 12) {
    category = 'too_short';
    level = 'Incomplete Fragment';
    politeness_my =
      'Keigo စကားစုအနည်းငယ်သာပါဝင်ပြီး ဝါကျမပြည့်စုံသေးပါ။ မေးခွန်းကို အပြည့်အစုံ ယဉ်ကျေးစွာ ပြန်ဖြေပေးပါ။';
    politeness_en =
      'This is only a short fragment. Build a complete polite sentence addressing the interviewer prompt.';
  }

  let tip_my =
    missingMarkers.length > 0
      ? `ထပ်ဖြည့်သင့်သော အဓိက Keigo စကားစုများ - ${missingMarkers.join(' / ')}။ စံပြအဖြေကို နားထောင်ပြီး ဝါကျအပြည့်အစုံ လေ့ကျင့်ပါ။`
      : 'အဓိက Keigo စကားစုအားလုံး ပါဝင်ပါသည်။ အသံထွက်တည်ငြိမ်မှုနှင့် ယုံကြည်မှုရှိသောလေသံဖြင့် ဆက်လက်လေ့ကျင့်ပါ။';
  let tip_en =
    missingMarkers.length > 0
      ? `Key Keigo phrases to add: ${missingMarkers.join(' / ')}. Listen to the model reply and practice speaking the full sentence.`
      : 'All key Keigo markers matched! Keep practicing smooth delivery and natural intonation.';

  if (convertedFromRomaji && passed) {
    tip_my += ' (Romaji ဖြင့် ဖြေဆိုမှုကို လက်ခံစစ်ဆေးပေးထားပါသည် — ဂျပန်အသံဖမ်း သို့မဟုတ် ဂျပန်စာဖြင့်လည်း လေ့ကျင့်ကြည့်ပါ။)';
    tip_en += ' (Graded from Romaji — try speaking with the mic or typing in Japanese script too!)';
  }

  return {
    score,
    passed,
    category,
    level,
    politeness_my,
    politeness_en,
    matched_markers: matchedMarkers,
    missing_markers: missingMarkers,
    tip_my,
    tip_en,
    graded_by: 'rubric-engine-v2',
  };
}

export const KeigoDojo: React.FC<KeigoDojoProps> = ({
  scenarios,
  lang,
  student,
  onRequireUpgrade,
  onGameEvent,
}) => {
  const isMy = lang === 'my';
  const isPro = Boolean(student?.is_pro);

  const [category, setCategory] = useState<'all' | KeigoScenario['sector']>('all');
  const [selectedId, setSelectedId] = useState(scenarios[0]?.id || '');
  const [answer, setAnswer] = useState('');
  const [interimText, setInterimText] = useState('');
  const [voiceState, setVoiceState] = useState<'idle' | 'starting' | 'listening' | 'processing'>('idle');
  const [voiceMode, setVoiceMode] = useState<VoiceSessionMode>('speech-and-mic');
  const [micBars, setMicBars] = useState<number[]>(ZERO_BARS);
  const [micPeak, setMicPeak] = useState(0);
  const [voiceErr, setVoiceErr] = useState<VoiceErrorInfo | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<{ my: string; en: string } | null>(null);
  const [recordedClip, setRecordedClip] = useState<{ url: string; blob: Blob; mimeType: string } | null>(null);
  const [playingClip, setPlayingClip] = useState(false);
  const [transcribing, setTranscribing] = useState(false);

  const [showModel, setShowModel] = useState(false);
  const [grading, setGrading] = useState(false);
  const [grade, setGrade] = useState<DetailedKeigoGrade | null>(null);

  const sessionRef = useRef<KeigoVoiceSession | null>(null);
  const baseAnswerRef = useRef('');
  const gotLiveTranscriptRef = useRef(false);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const clipUrlRef = useRef<string | null>(null);

  const listening = voiceState === 'starting' || voiceState === 'listening';
  const hasAnyVoiceCapability = useMemo(
    () => supportsJapaneseRecognition() || supportsMediaRecording(),
    [],
  );

  const visibleScenarios = useMemo(() => {
    if (category === 'all') return scenarios;
    return scenarios.filter((s) => s.sector === category);
  }, [scenarios, category]);

  const foundIdx = visibleScenarios.findIndex((s) => s.id === selectedId);
  const currentIndex = foundIdx >= 0 ? foundIdx : 0;
  const current = visibleScenarios[currentIndex] || scenarios[0];
  const locked = current && !current.isFree && !isPro;

  const starterChips = useMemo(() => {
    if (!current) return DEFAULT_STARTER_CHIPS;
    const markers = (current.required_markers || []).filter(Boolean).slice(0, 4);
    return markers.length > 0 ? markers : DEFAULT_STARTER_CHIPS;
  }, [current]);

  function clearRecordedClip() {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current = null;
    }
    setPlayingClip(false);
    if (clipUrlRef.current) {
      URL.revokeObjectURL(clipUrlRef.current);
      clipUrlRef.current = null;
    }
    setRecordedClip(null);
  }

  function abortActiveVoice() {
    if (sessionRef.current) {
      sessionRef.current.abort();
      sessionRef.current = null;
    }
    setVoiceState('idle');
    setInterimText('');
    setMicBars(ZERO_BARS);
    setMicPeak(0);
  }

  // Cleanup mic, audio clip, and TTS on unmount
  useEffect(() => {
    return () => {
      sessionRef.current?.abort();
      sessionRef.current = null;
      stopSpeaking();
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current = null;
      }
      if (clipUrlRef.current) {
        URL.revokeObjectURL(clipUrlRef.current);
        clipUrlRef.current = null;
      }
    };
  }, []);

  function resetScenarioState() {
    abortActiveVoice();
    clearRecordedClip();
    stopSpeaking();
    setAnswer('');
    setGrade(null);
    setShowModel(false);
    setVoiceErr(null);
    setVoiceNotice(null);
    setTranscribing(false);
  }

  function selectScenario(sc: KeigoScenario) {
    playClick();
    resetScenarioState();
    setSelectedId(sc.id);
  }

  function playPromptAudio(text: string, rate: number) {
    if (listening) {
      sessionRef.current?.stop();
      sessionRef.current = null;
    }
    if (audioElRef.current) {
      audioElRef.current.pause();
      setPlayingClip(false);
    }
    speakJapanese(text, rate);
  }

  function insertChip(phrase: string) {
    playClick();
    setAnswer((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return `${phrase}。`;
      if (trimmed.includes(phrase)) return prev;
      return `${trimmed}${trimmed.endsWith('。') || trimmed.endsWith('、') ? '' : '、'}${phrase}。`;
    });
  }

  function togglePlaybackClip() {
    if (!recordedClip) return;
    stopSpeaking();
    if (playingClip && audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
      setPlayingClip(false);
      return;
    }
    const audio = new Audio(recordedClip.url);
    audioElRef.current = audio;
    audio.onended = () => setPlayingClip(false);
    audio.onerror = () => setPlayingClip(false);
    setPlayingClip(true);
    void audio.play().catch(() => setPlayingClip(false));
  }

  function toggleVoice() {
    if (listening) {
      sessionRef.current?.stop();
      sessionRef.current = null;
      return;
    }

    if (!hasAnyVoiceCapability) {
      setVoiceErr(formatVoiceError('unsupported-stt'));
      return;
    }

    playClick();
    clearRecordedClip();
    setVoiceErr(null);
    setVoiceNotice(null);
    setInterimText('');
    setGrade(null);

    baseAnswerRef.current = answer.trim();
    gotLiveTranscriptRef.current = false;

    const session = startKeigoVoiceSession({
      onStateChange: (nextState) => {
        setVoiceState(nextState);
        if (nextState === 'idle') {
          sessionRef.current = null;
          setInterimText('');
        }
      },
      onModeChange: (nextMode) => {
        setVoiceMode(nextMode);
      },
      onTranscript: ({ finalText, interimText: interim }) => {
        const cleanFinal = finalText.trim();
        const cleanInterim = interim.trim();
        if (cleanFinal || cleanInterim) {
          gotLiveTranscriptRef.current = true;
          setVoiceErr(null);
        }
        const base = baseAnswerRef.current;
        if (cleanFinal) {
          setAnswer(base ? `${base} ${cleanFinal}` : cleanFinal);
        }
        setInterimText(cleanInterim);
      },
      onLevels: (bars, peak) => {
        setMicBars(bars);
        setMicPeak(peak);
      },
      onRecordedAudio: (blob, url, mimeType) => {
        if (clipUrlRef.current) {
          URL.revokeObjectURL(clipUrlRef.current);
        }
        clipUrlRef.current = url;
        setRecordedClip({ url, blob, mimeType });

        // If browser live SpeechRecognition wasn't available or captured nothing, try server transcription fallback
        if (!gotLiveTranscriptRef.current) {
          setTranscribing(true);
          void transcribeJapaneseAudio(blob, API_BASE).then((tr) => {
            setTranscribing(false);
            if (tr.ok && tr.text) {
              const base = baseAnswerRef.current;
              setAnswer(base ? `${base} ${tr.text}` : tr.text);
              setVoiceErr(null);
              setVoiceNotice({
                my: 'သင့်အသံဖမ်းချက်ကို ဂျပန်စာသားအဖြစ် ပြောင်းလဲပြီးပါပြီ။ စစ်ဆေးပြီး အမှတ်စစ်ခလုတ်ကိုနှိပ်ပါ။',
                en: 'Your voice recording was transcribed into Japanese. Review it and tap Grade My Keigo.',
              });
            } else if (!supportsJapaneseRecognition() || tr.unavailable) {
              setVoiceNotice({
                my: 'သင့်အသံကို ဖမ်းယူပြီးပါပြီ (အောက်တွင် ပြန်နားထောင်နိုင်ပါသည်)။ တိုက်ရိုက်အသံမှစာသားပြောင်းရန် Chrome သို့မဟုတ် Safari တွင်ဖွင့်ပါ — သို့မဟုတ် အောက်တွင် စာရိုက်/Keigo စကားစုနှိပ်၍ အမှတ်စစ်ပါ။',
                en: 'Your voice clip was recorded (tap Play My Voice below). Open in Chrome or Safari for live Japanese dictation, or type/tap phrases below to grade.',
              });
            }
          });
        }
      },
      onError: (err) => {
        setVoiceErr(err);
      },
    });

    sessionRef.current = session;
  }

  async function handleGrade() {
    if (!current) return;
    if (listening) {
      sessionRef.current?.stop();
      sessionRef.current = null;
    }

    const fullReply = `${answer}${interimText ? (answer.trim() ? ' ' : '') + interimText : ''}`.trim();
    if (!fullReply) return;
    if (interimText) {
      setAnswer(fullReply);
      setInterimText('');
    }

    playClick();
    setGrading(true);

    // Run strict v2 rubric locally immediately
    const localResult = gradeKeigoLocally({
      user_response_ja: fullReply,
      required_markers: current.required_markers,
      model_answer_ja: current.model_answer_ja,
      prompt_ja: current.prompt_ja,
      model_answer_reading: current.model_answer_reading,
    });

    // Reject empty, non-Japanese, gibberish, spam, or blatantly rude speech immediately
    if (
      localResult.category === 'empty' ||
      localResult.category === 'non_japanese' ||
      localResult.category === 'spam' ||
      (localResult.category === 'rude_casual' && localResult.score <= 28)
    ) {
      setGrade(localResult);
      onGameEvent?.('wrong', 0);
      setGrading(false);
      return;
    }

    let finalGrade: DetailedKeigoGrade = localResult;

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 9000);
    try {
      const res = await fetch(`${API_BASE}/api/ai/grade-keigo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenario_id: current.id,
          prompt_ja: current.prompt_ja,
          model_answer_ja: current.model_answer_ja,
          model_answer_reading: current.model_answer_reading,
          required_markers: current.required_markers,
          user_response_ja: fullReply,
        }),
        signal: controller.signal,
      });

      if (res.ok) {
        const data = (await res.json()) as { ok?: boolean; result?: DetailedKeigoGrade };
        const srv = data?.ok ? data.result : null;
        // Accept live Gemini or upgraded v2 worker results; override legacy lenient "rubric-engine"
        if (srv && (srv.graded_by === 'gemini-live' || srv.graded_by === 'rubric-engine-v2')) {
          let safeScore = Math.max(0, Math.min(100, Math.round(Number(srv.score ?? localResult.score))));
          if (localResult.category === 'off_topic' || localResult.category === 'too_short') {
            safeScore = Math.min(safeScore, 55);
          }
          finalGrade = {
            ...localResult,
            ...srv,
            score: safeScore,
            passed: safeScore >= PASS_SCORE_THRESHOLD,
            matched_markers: Array.isArray(srv.matched_markers)
              ? srv.matched_markers
              : localResult.matched_markers,
            missing_markers: Array.isArray(srv.missing_markers)
              ? srv.missing_markers
              : localResult.missing_markers,
            politeness_my: srv.politeness_my || localResult.politeness_my,
            politeness_en: srv.politeness_en || localResult.politeness_en,
            tip_my: srv.tip_my || localResult.tip_my,
            tip_en: srv.tip_en || localResult.tip_en,
          };
        }
      }
    } catch {
      // Network offline or timeout: fall back cleanly to strict local v2 rubric
      finalGrade = localResult;
    } finally {
      window.clearTimeout(timeoutId);
      setGrade(finalGrade);
      if (finalGrade.score >= PASS_SCORE_THRESHOLD) {
        onGameEvent?.('correct', 40, 'keigo');
      } else {
        onGameEvent?.('wrong', 0);
      }
      setGrading(false);
    }
  }

  if (!current) return null;

  const isPass = Boolean(grade && grade.score >= PASS_SCORE_THRESHOLD);
  const isSevereFail = Boolean(grade && grade.score < 40);
  const composedPreview = `${answer}${interimText ? (answer.trim() ? ' ' : '') + interimText : ''}`;

  return (
    <div className="max-w-[640px] mx-auto space-y-5">
      {/* Direct Headline */}
      <div className="flex items-end justify-between gap-3">
        <h2
          className={
            isMy
              ? 'font-my-display text-2xl sm:text-3xl font-bold text-[#F5F2EC]'
              : 'text-2xl sm:text-3xl font-bold text-[#F5F2EC]'
          }
        >
          {isMy ? 'ဂျပန် Keigo အင်တာဗျူး လေ့ကျင့်ခန်း' : 'Japanese Keigo Interview Dojo'}
        </h2>
        <span className="text-xs font-bold font-latin text-[#A1A6B4] shrink-0">
          {currentIndex + 1} / {visibleScenarios.length}
        </span>
      </div>

      {/* Category Filter Tabs (All | Kaigo | Food & Hotel | Interview) */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
        {KEIGO_CATEGORY_TABS.map((tab) => {
          const active = category === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                playClick();
                resetScenarioState();
                setCategory(tab.id);
                const nextList =
                  tab.id === 'all' ? scenarios : scenarios.filter((s) => s.sector === tab.id);
                if (nextList[0]) {
                  setSelectedId(nextList[0].id);
                }
              }}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                active
                  ? 'bg-[#F0B44C] text-[#1F1504]'
                  : 'bg-[#1B1E27] text-[#A1A6B4] hover:text-[#F5F2EC]'
              }`}
            >
              <span className={isMy ? 'font-my-heading' : ''}>{isMy ? tab.my : tab.en}</span>
            </button>
          );
        })}
      </div>

      {/* Clean Horizontal Lesson Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
        {visibleScenarios.map((sc, i) => {
          const isLock = !sc.isFree && !isPro;
          const active = sc.id === current.id;
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => selectScenario(sc)}
              className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                active
                  ? 'bg-[#23B98E] text-[#091813]'
                  : 'bg-[#1B1E27] text-[#A1A6B4] hover:bg-[#242836] hover:text-[#F5F2EC]'
              }`}
            >
              <span className="font-latin">{i + 1}</span>
              <span className={`max-w-[130px] truncate ${isMy ? 'font-my-heading' : ''}`}>
                {isMy ? sc.title_my : sc.title_en}
              </span>
              {isLock && <Lock className="w-3 h-3 shrink-0 opacity-80" strokeWidth={2.2} />}
            </button>
          );
        })}
      </div>

      {/* Active Dialogue Stage */}
      {locked ? (
        <div className="rounded-[28px] bg-[#1B1E27] p-7 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#242836] mx-auto flex items-center justify-center">
            <Lock className="w-6 h-6 text-[#E6AE4C]" strokeWidth={2.2} />
          </div>
          <h3
            className={
              isMy
                ? 'font-my-heading text-lg font-bold text-[#F5F2EC]'
                : 'text-lg font-bold text-[#F5F2EC]'
            }
          >
            {isMy
              ? `Keigo အင်တာဗျူး ${scenarios.length} မျိုးလုံး ဖွင့်လှစ်ရန်`
              : `Unlock All ${scenarios.length} Keigo Interview Drills`}
          </h3>
          <p className="font-my-body text-sm text-[#A1A6B4] max-w-md mx-auto">
            {isMy
              ? `Caregiving၊ Food Service နှင့် ဂျပန်အလုပ်ရှင်အင်တာဗျူး ${scenarios.length} မျိုးလုံးကို AI Keigo အမှတ်ပေးစနစ်ဖြင့် လေ့ကျင့်နိုင်ရန် Pro ဖွင့်လှစ်ပါ။`
              : `Upgrade with KBZPay to practice all ${scenarios.length} real hiring and workplace Keigo dialogues with AI politeness grading.`}
          </p>
          <button
            type="button"
            onClick={onRequireUpgrade}
            className="btn-tactile btn-vermilion px-6 min-h-[52px] rounded-2xl text-sm font-bold cursor-pointer"
          >
            <span className={isMy ? 'font-my-heading' : ''}>
              {isMy ? 'KBZPay ဖြင့် Pro ဖွင့်မည်' : 'Unlock Pro via KBZPay'}
            </span>
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Calm Situation Note */}
          <p className="font-my-body text-sm text-[#A1A6B4] px-1">{current.context_my}</p>

          {/* Chat-Style Japanese Interviewer Speech Bubble */}
          <div className="rounded-[24px] rounded-tl-md bg-[#1B1E27] p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#132A23] text-[#23B98E] flex items-center justify-center shrink-0">
                  <MessageCircle className="w-4 h-4" strokeWidth={2.2} />
                </div>
                <div className="min-w-0">
                  <div className="font-jp text-xs font-bold text-[#23B98E] truncate">
                    {current.interviewer_role_ja}
                  </div>
                  <div className="font-my-body text-[11px] text-[#A1A6B4] truncate">
                    {current.interviewer_role_my}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => playPromptAudio(current.prompt_ja, 0.92)}
                  className="w-10 h-10 rounded-full bg-[#242836] hover:bg-[#2E3342] text-[#E6AE4C] flex items-center justify-center cursor-pointer transition"
                  aria-label={isMy ? 'မေးခွန်းနားထောင်' : 'Play Japanese prompt'}
                >
                  <Volume2 className="w-4 h-4" strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  onClick={() => playPromptAudio(current.prompt_ja, 0.72)}
                  className="h-9 px-2.5 rounded-full bg-[#0D0F14] text-xs font-bold font-latin text-[#A1A6B4] hover:text-[#F5F2EC] cursor-pointer transition"
                >
                  0.7x
                </button>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <p className="font-jp text-[19px] sm:text-[20px] font-bold text-[#F5F2EC] leading-relaxed">
                {current.prompt_ja}
              </p>
              <p className="font-jp text-xs text-[#E6AE4C]">{current.prompt_reading}</p>
              <p className="font-my-body text-sm text-[#A1A6B4] pt-0.5">{current.prompt_my}</p>
            </div>
          </div>

          {/* Thumb-First Microphone, Live Level Meter & Response Composer */}
          <div className="rounded-[24px] bg-[#1B1E27] p-5 space-y-4">
            {/* Centered 64px Pulsing Microphone Button + Live Audio Level Meter */}
            <div className="flex flex-col items-center gap-3 pt-1">
              <div className="relative flex items-center justify-center">
                {listening && (
                  <span className="absolute inset-0 rounded-full bg-[#E5534B]/35 animate-ping" />
                )}
                <button
                  type="button"
                  onClick={toggleVoice}
                  aria-label={listening ? 'Stop recording' : 'Speak Japanese'}
                  className={`relative btn-tactile btn-vermilion w-16 h-16 rounded-full flex items-center justify-center cursor-pointer ${
                    listening ? 'ring-4 ring-[#E5534B]/45' : ''
                  }`}
                >
                  {voiceState === 'starting' ? (
                    <Loader2 className="w-6 h-6 animate-spin" strokeWidth={2.2} />
                  ) : listening ? (
                    <MicOff className="w-6 h-6" strokeWidth={2.2} />
                  ) : (
                    <Mic className="w-6 h-6" strokeWidth={2.2} />
                  )}
                </button>
              </div>

              <span
                className={`text-xs font-semibold text-center ${
                  listening ? 'text-[#FF8F8C]' : 'text-[#A1A6B4]'
                } ${isMy ? 'font-my-body' : ''}`}
              >
                {voiceState === 'starting'
                  ? isMy
                    ? 'မိုက်ခရိုဖုန်း ဖွင့်နေပါသည်...'
                    : 'Opening microphone...'
                  : listening
                    ? voiceMode === 'recorder-only'
                      ? isMy
                        ? 'အသံဖမ်းယူနေပါသည် — ပြောပြီးပါက ရပ်ရန် ထပ်နှိပ်ပါ'
                        : 'Recording voice clip — tap to stop when finished'
                      : isMy
                        ? 'ဂျပန်စကား နားထောင်နေပါသည် — ပြောပြီးပါက ထပ်နှိပ်၍ရပ်ပါ'
                        : 'Listening in Japanese — speak clearly, tap to stop'
                    : isMy
                      ? 'မိုက်ခရိုဖုန်းနှိပ်၍ ဂျပန်လိုပြောပါ သို့မဟုတ် အောက်တွင်ရိုက်ပါ'
                      : 'Tap mic to speak Japanese, or type / tap Keigo chips below'}
              </span>

              {/* Real-Time AnalyserNode Audio Level Bars */}
              {listening && (
                <div className="w-full max-w-[280px] rounded-2xl bg-[#0D0F14] border border-[#2E3342] px-4 py-2.5 space-y-1.5">
                  <div className="flex items-end justify-center gap-1.5 h-8" aria-hidden="true">
                    {micBars.map((lvl, idx) => {
                      const heightPct =
                        voiceMode === 'speech-only'
                          ? 22 + ((idx * 17) % 45)
                          : Math.max(14, Math.min(100, Math.round(lvl * 100)));
                      const activeBar = voiceMode === 'speech-only' || lvl > 0.08;
                      return (
                        <span
                          key={idx}
                          className={`w-1.5 rounded-full transition-all duration-75 ${
                            activeBar ? 'bg-[#28C295]' : 'bg-[#2E3342]'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#A1A6B4]">
                    <span className={isMy ? 'font-my-body' : ''}>
                      {voiceMode === 'speech-only'
                        ? isMy
                          ? 'တိုက်ရိုက်ဂျပန်အသံဖမ်း (ja-JP)'
                          : 'Live Japanese STT (ja-JP)'
                        : micPeak > 0.04
                          ? isMy
                            ? 'အသံဖမ်းယူရရှိနေပါသည်'
                            : 'Microphone hearing your voice'
                          : isMy
                            ? 'မိုက်ခရိုဖုန်းအနီးသို့ကပ်၍ ပြောပါ'
                            : 'Speak into your microphone...'}
                    </span>
                    <span className="font-latin font-bold text-[#28C295]">
                      {voiceMode === 'speech-only' ? 'LIVE' : `${Math.round(micPeak * 100)}%`}
                    </span>
                  </div>
                </div>
              )}

              {/* Live Interim Speech Preview */}
              {interimText && (
                <div className="w-full rounded-xl bg-[#0D0F14]/90 border border-[#28C295]/40 px-3.5 py-2 text-xs font-jp text-[#28C295]">
                  <span className="opacity-70 mr-1.5">{isMy ? 'ဖမ်းယူနေဆဲ -' : 'Hearing:'}</span>
                  <span>{interimText}</span>
                </div>
              )}

              {/* Voice Clip Playback & Transcription Status */}
              {(recordedClip || transcribing) && !listening && (
                <div className="w-full rounded-2xl bg-[#0D0F14] border border-[#2E3342] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {recordedClip && (
                      <button
                        type="button"
                        onClick={togglePlaybackClip}
                        className="px-3 py-1.5 rounded-xl bg-[#242836] hover:bg-[#2E3342] text-xs font-bold text-[#F5F2EC] inline-flex items-center gap-1.5 cursor-pointer transition"
                      >
                        {playingClip ? (
                          <Square className="w-3.5 h-3.5 text-[#E5534B]" strokeWidth={2.2} />
                        ) : (
                          <Play className="w-3.5 h-3.5 text-[#28C295]" strokeWidth={2.2} />
                        )}
                        <span className={isMy ? 'font-my-heading' : ''}>
                          {playingClip
                            ? isMy
                              ? 'ရပ်မည်'
                              : 'Stop'
                            : isMy
                              ? 'မိမိအသံ ပြန်နားထောင်မည်'
                              : 'Play My Voice'}
                        </span>
                      </button>
                    )}
                    {transcribing && (
                      <span className="text-xs text-[#F0B44C] inline-flex items-center gap-1.5">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span className={isMy ? 'font-my-body' : ''}>
                          {isMy ? 'ဂျပန်စာသားပြောင်းနေသည်...' : 'Transcribing Japanese...'}
                        </span>
                      </span>
                    )}
                  </div>
                  {recordedClip && (
                    <button
                      type="button"
                      onClick={clearRecordedClip}
                      className="text-[11px] font-semibold text-[#A1A6B4] hover:text-[#F5F2EC] cursor-pointer"
                    >
                      {isMy ? 'ဖျက်မည်' : 'Discard'}
                    </button>
                  )}
                </div>
              )}
            </div>

            {voiceErr && (
              <div className="rounded-2xl bg-[#2D151B] border border-[#E5534B]/40 px-4 py-3 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[#FF8F8C] shrink-0 mt-0.5" strokeWidth={2.2} />
                <p className={`text-xs text-[#FFD4D2] ${isMy ? 'font-my-body' : ''}`}>
                  {isMy ? voiceErr.my : voiceErr.en}
                </p>
              </div>
            )}

            {voiceNotice && !voiceErr && (
              <div className="rounded-2xl bg-[#132A23]/80 border border-[#28C295]/30 px-4 py-2.5">
                <p className={`text-xs text-[#D7F5EA] ${isMy ? 'font-my-body' : ''}`}>
                  {isMy ? voiceNotice.my : voiceNotice.en}
                </p>
              </div>
            )}

            {/* Tappable Polite Keigo Starter Phrase Chips */}
            <div className="space-y-2">
              <div className={`text-xs font-semibold text-[#A1A6B4] ${isMy ? 'font-my-body' : ''}`}>
                {isMy
                  ? 'အသုံးဝင်သော ယဉ်ကျေး Keigo စကားစုများ (ဝါကျအပြည့်အစုံတွင် ထည့်သုံးပါ)'
                  : 'Key Keigo phrases for this scenario (build a full polite sentence)'}
              </div>
              <div className="flex flex-wrap gap-2">
                {starterChips.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => insertChip(phrase)}
                    className="px-3.5 py-2 rounded-xl bg-[#242836] hover:bg-[#2E3342] text-xs font-jp font-semibold text-[#F5F2EC] cursor-pointer transition active:translate-y-0.5"
                  >
                    + {phrase}
                  </button>
                ))}
              </div>
            </div>

            {/* Clean Sunken Response Textarea */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[11px] font-semibold text-[#A1A6B4] ${isMy ? 'font-my-body' : ''}`}>
                  {isMy ? 'သင့်ဂျပန် Keigo အဖြေ' : 'Your Japanese Keigo Reply'}
                </span>
                {composedPreview.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setAnswer('');
                      setInterimText('');
                      setGrade(null);
                    }}
                    className="text-[11px] font-semibold text-[#A1A6B4] hover:text-[#F5F2EC] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" strokeWidth={2.2} />
                    <span className={isMy ? 'font-my-body' : ''}>{isMy ? 'ရှင်းမည်' : 'Clear'}</span>
                  </button>
                )}
              </div>
              <textarea
                rows={3}
                value={answer}
                onChange={(e) => {
                  setAnswer(e.target.value);
                  if (grade) setGrade(null);
                }}
                placeholder={
                  isMy
                    ? 'ဥပမာ - 佐藤様、失礼いたします。お昼ご飯のお時間になりましたので、お迎えに参りました。'
                    : 'Example: 佐藤様、失礼いたします。お昼ご飯のお時間になりましたので、お迎えに参りました。'
                }
                className="w-full p-4 rounded-2xl bg-[#0D0F14] border-2 border-[#2E3342] text-[#F5F2EC] placeholder:text-[#6E6C67] font-jp text-sm focus:border-[#23B98E] focus:outline-none transition"
              />
            </div>

            {/* Primary Grade CTA */}
            <button
              type="button"
              disabled={grading || !composedPreview.trim()}
              onClick={handleGrade}
              className={`btn-tactile w-full min-h-[52px] rounded-2xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition ${
                composedPreview.trim()
                  ? 'btn-jade'
                  : 'bg-[#242836] text-[#6E6C67] cursor-not-allowed'
              }`}
            >
              {grading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" strokeWidth={2.2} />
              )}
              <span className={isMy ? 'font-my-heading' : ''}>
                {grading
                  ? isMy
                    ? 'Keigo စစ်ဆေးနေပါသည်...'
                    : 'Grading Your Keigo...'
                  : isMy
                    ? 'Keigo အမှတ်စစ်ဆေးမည်'
                    : 'Grade My Keigo'}
              </span>
            </button>
          </div>

          {/* Instant Honest AI / Rubric Feedback Card */}
          {grade && (
            <div
              className={`rounded-[24px] p-5 space-y-3.5 ${
                isPass
                  ? 'bg-[#132A23] border-t-2 border-[#28C295]'
                  : 'bg-[#2D151B] border-t-2 border-[#E5534B]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {isPass ? (
                      <CheckCircle2 className="w-5 h-5 text-[#28C295] shrink-0" strokeWidth={2.3} />
                    ) : isSevereFail ? (
                      <XCircle className="w-5 h-5 text-[#FF6B6B] shrink-0" strokeWidth={2.3} />
                    ) : (
                      <AlertTriangle className="w-5 h-5 text-[#F0B44C] shrink-0" strokeWidth={2.3} />
                    )}
                    <span className="text-base font-bold text-[#F5F2EC]">{grade.level}</span>
                  </div>
                  <div
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      isPass
                        ? 'bg-[#28C295]/20 text-[#28C295]'
                        : isSevereFail
                          ? 'bg-[#E5534B]/25 text-[#FF8F8C]'
                          : 'bg-[#F0B44C]/20 text-[#F0B44C]'
                    } ${isMy ? 'font-my-heading' : ''}`}
                  >
                    {isPass
                      ? isMy
                        ? 'အောင်မြင်ပါသည် (Pass)'
                        : 'PASSED (SSW Polite Keigo)'
                      : isSevereFail
                        ? isMy
                          ? 'မှားယွင်းနေပါသည် — ထပ်မံဖြေဆိုပါ'
                          : 'INCORRECT — TRY AGAIN IN POLITE JAPANESE'
                        : isMy
                          ? 'မအောင်မြင်သေးပါ — Keigo ထပ်ဖြည့်ပါ'
                          : 'NOT PASSED — NEEDS KEIGO IMPROVEMENT'}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div
                    className={`text-2xl font-extrabold font-latin leading-none ${
                      grade.score >= 85
                        ? 'text-[#28C295]'
                        : grade.score >= PASS_SCORE_THRESHOLD
                          ? 'text-[#4CE0B3]'
                          : grade.score >= 40
                            ? 'text-[#F0B44C]'
                            : 'text-[#FF6B6B]'
                    }`}
                  >
                    {grade.score}/100
                  </div>
                  <div className="text-[10px] font-latin text-[#A1A6B4] mt-1">
                    Pass {PASS_SCORE_THRESHOLD}+
                  </div>
                </div>
              </div>

              <p className={`text-sm text-[#F5F2EC] ${isMy ? 'font-my-body' : ''}`}>
                {isMy ? grade.politeness_my : grade.politeness_en || grade.politeness_my}
              </p>
              <p
                className={`text-xs ${isPass ? 'text-[#A7EBD6]' : 'text-[#F0B44C]'} ${
                  isMy ? 'font-my-body' : ''
                }`}
              >
                {isMy ? grade.tip_my : grade.tip_en || grade.tip_my}
              </p>

              {/* Matched Keigo Markers */}
              {grade.matched_markers.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className={`text-[11px] font-semibold text-[#28C295] ${isMy ? 'font-my-body' : ''}`}>
                    {isMy ? 'ပါဝင်ပြီးသော Keigo စကားစုများ' : 'Matched Keigo Markers'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {grade.matched_markers.map((m, mi) => (
                      <span
                        key={mi}
                        className="px-3 py-1 rounded-full bg-[#12141A]/60 text-[#28C295] font-jp text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2.2} />
                        {m}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Missing Expected Keigo Markers */}
              {grade.missing_markers.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className={`text-[11px] font-semibold text-[#FF8F8C] ${isMy ? 'font-my-body' : ''}`}>
                    {isMy
                      ? 'လိုအပ်နေသေးသော Keigo စကားစုများ (နှိပ်၍ထည့်နိုင်သည်)'
                      : 'Missing Expected Keigo Phrases (tap to insert)'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {grade.missing_markers.map((m, mi) => (
                      <button
                        key={mi}
                        type="button"
                        onClick={() => insertChip(m)}
                        className="px-3 py-1 rounded-full bg-[#12141A]/70 hover:bg-[#12141A] border border-[#E5534B]/40 text-[#FFABA8] font-jp text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition"
                      >
                        <XCircle className="w-3.5 h-3.5 text-[#E5534B]" strokeWidth={2.2} />
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Collapsible Model Answer & Common Mistake */}
          <div className="rounded-[24px] bg-[#1B1E27] overflow-hidden">
            <button
              type="button"
              onClick={() => {
                playClick();
                setShowModel((m) => !m);
              }}
              className="w-full px-5 py-4 flex items-center justify-between text-left cursor-pointer hover:bg-[#242836]/60 transition"
            >
              <span
                className={`text-sm font-bold text-[#F5F2EC] ${isMy ? 'font-my-heading' : ''}`}
              >
                {isMy ? 'စံပြ Keigo အဖြေနှင့် သတိပြုရန်အချက်' : 'Model Answer & Common Mistake'}
              </span>
              {showModel ? (
                <ChevronUp className="w-4 h-4 text-[#A1A6B4]" strokeWidth={2.2} />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#A1A6B4]" strokeWidth={2.2} />
              )}
            </button>

            {showModel && (
              <div className="px-5 pb-5 space-y-4">
                <div className="rounded-2xl bg-[#0D0F14] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#23B98E]">
                      {isMy ? 'ဂျပန်လုပ်ငန်းခွင် စံပြအဖြေ' : 'Model Polite Reply'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => playPromptAudio(current.model_answer_ja, 0.9)}
                        className="px-3 py-1.5 rounded-full bg-[#242836] text-xs font-semibold text-[#F5F2EC] flex items-center gap-1 cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5 text-[#23B98E]" strokeWidth={2.2} />
                        <span>Normal</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => playPromptAudio(current.model_answer_ja, 0.7)}
                        className="px-2.5 py-1.5 rounded-full bg-[#1B1E27] text-xs font-bold font-latin text-[#A1A6B4] cursor-pointer"
                      >
                        0.7x
                      </button>
                    </div>
                  </div>
                  <p className="font-jp text-base font-bold text-[#F5F2EC] leading-relaxed">
                    {current.model_answer_ja}
                  </p>
                  <p className="font-jp text-xs text-[#E6AE4C]">{current.model_answer_reading}</p>
                  <p className="font-my-body text-sm text-[#A1A6B4]">{current.model_answer_my}</p>
                </div>

                <div className="rounded-2xl bg-[#2D151B]/70 p-4 flex items-start gap-2.5">
                  <AlertTriangle
                    className="w-4 h-4 text-[#E5534B] shrink-0 mt-1"
                    strokeWidth={2.2}
                  />
                  <p className="font-my-body text-xs text-[#F5F2EC]">
                    <strong className="text-[#FF8F8C]">
                      {isMy ? 'သတိပြုရန်အချက် - ' : 'Common Mistake: '}
                    </strong>
                    {current.common_mistake_my}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
