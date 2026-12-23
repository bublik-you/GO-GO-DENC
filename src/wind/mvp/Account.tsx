import { useState, type FormEvent } from "react";
import { ArrowRight, Check, ShieldCheck, Sparkles } from "lucide-react";
import { DialogSheet } from "../components/DialogSheet";
import { WindCharacter } from "../components/WindCharacter";
import { api, clearGuest, downloadState, exportState, flush, hasServer, message, restartSession, visitorId, type Session } from "./client";

export type AccountAction = "login"|"register"|"logout"|"delete"|"privacy"|"feedback"|"premium";
const titles = {
  login:"Войти", register:"Создать аккаунт", logout:"Выйти из аккаунта?", delete:"Удалить данные?",
  privacy:"Документы и данные", feedback:"Обратная связь", premium:"WIND Premium",
};

function Documents() {
  return <div className="m-docs">
    <strong>Проект документов · 17 декабря 2026</strong>
    <p>Перед публичным запуском нужны юридическая проверка, реквизиты оператора и контакт для отзыва согласия. Пока используй учебные данные.</p>
    <details><summary>Политика конфиденциальности</summary>
      <p>Гостевые записи остаются в браузере. В аккаунте на сервере хранятся адрес почты, хеш пароля, настройки, прогресс, журнал, история чата и сведения о подписке. Сессионный cookie нужен для входа. Исходные файлы разбираются на устройстве.</p>
      <p>Аналитика по выбору учитывает события и случайный идентификатор без сумм и текстов. Для работы сервиса регистрируются факт регистрации, обращения к ИИ и действия с подпиской. Для объяснения с ИИ нужна отдельная настройка в чате.</p>
      <p>В настройках WIND можно разрешить или отключить ИИ. Выбор, версия условий и дата сохраняются для аккаунта. По твоему согласию Yandex AI Studio получит сообщения, стиль и до трёх последних пар реплик. Память по выбору хранит на сервере до шести пар реплик, план распределения денег, цель, привычку и стиль. При включённой памяти модель учитывает эти сведения, пройденные темы и повторные ошибки. Сводка из журнала передаётся по отдельному разрешению на один вопрос без названий целей и комментариев. Память можно посмотреть, отключить и удалить в чате. История локального и учебного режима очищается отдельно.</p>
    </details>
    <details><summary>Пользовательское соглашение</summary>
      <p>Это образовательная платформа. Симуляторы работают с условными деньгами. Сервис не проводит банковские операции, а ответы WIND не являются индивидуальными инвестиционными рекомендациями. Никому не передавай пароли и банковские коды.</p>
      <p>Базовый доступ бесплатный. Заявка на Premium ни к чему не обязывает. В тестовом режиме списаний нет.</p>
    </details>
    <details><summary>Согласие на обработку данных</summary>
      <p>Разрешаю хранить и обрабатывать перечисленные данные для создания аккаунта, сохранения записей и обучения до удаления аккаунта. Перенос гостевых данных и продуктовая аналитика включаются отдельно.</p>
      <p>В профиле можно скачать копию, удалить аккаунт и отозвать согласие. Очистка данных браузера удаляет гостевые записи. Резервные копии требуют отдельного регламента удаления.</p>
    </details>
  </div>;
}

export function Account({action,session,onUpdate,onClose,analytics}:{
  action:AccountAction;session:Session;onUpdate:(data:Session)=>void;onClose:()=>void;analytics:boolean;
}) {
  const [mode,setMode]=useState(action);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [thanks,setThanks]=useState(false);
  const [renew,setRenew]=useState(false);
  const [copied,setCopied]=useState(false);
  const {user,subscription:sub}=session;
  const signup=mode==="register";
  function change(next:AccountAction) { setMode(next);setError(""); }
  async function run(job:()=>Promise<void>) {
    if (busy) return;
    setError("");setBusy(true);
    try { await job(); } catch(reason) { setError(message(reason)); }
    finally { setBusy(false); }
  }
  function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form=new FormData(e.currentTarget);
    void run(async()=>{
      if(mode==="feedback"){
        await api("feedback",{text:form.get("text")});setThanks(true);return;
      }
      if(mode==="logout" || mode==="delete"){
        if (!user){clearGuest();return;}
        if(mode==="logout" && !await flush()) {setError("Изменения не сохранены. Скачай копию и проверь сеть.");return;}
        await api(mode,mode==="delete"?{password:form.get("password")}:{});
      } else {
        const credentials={email:form.get("email"),password:form.get("password")};
        await api(mode,signup?{...credentials,consent:form.has("consent"),state:form.has("import")?exportState():{},
          visitor:analytics?visitorId():undefined}:credentials);
      }
      restartSession();
    });
  }
  function subscription(path:"request"|"cancel"|"checkout") {
    void run(async()=>{
      const next = await api<Session>("premium/"+path,path==="checkout"?{test:true,renew}:{});
      onUpdate({...session,...next});
    });
  }
  const offline=<p className="m-response">Открыта гостевая версия. Для этой функции нужно подключение к серверу WIND.</p>;
  return <DialogSheet title={titles[mode]} onClose={()=>{if(!busy)onClose()}} className="m-account">
    <div className="m-stack">
      {mode==="privacy" && <><Documents/><button className="outline-button" onClick={downloadState}>Скачать мои данные в JSON</button>
        <button className="m-danger" onClick={()=>change("delete")}>{user?"Удалить аккаунт и данные":"Очистить гостевые данные"}</button></>}
      {(signup||mode==="login")&& (hasServer()?<>
        <form className="m-stack" onSubmit={submit} key={mode}>
          <label className="knowledge-field">Почта<input type="email" name="email" required autoComplete="email" placeholder="name@example.com" maxLength={254}/></label>
          <label className="knowledge-field">Пароль<input type="password" autoComplete={signup?"new-password":"current-password"} name="password"
            required minLength={10} maxLength={256} placeholder="Не меньше 10 символов"/></label>
          {signup?<><Documents/>
            <label className="m-check"><input type="checkbox" required name="consent"/>Принимаю соглашение и даю согласие на обработку данных по политике конфиденциальности</label>
            <label className="m-check"><input type="checkbox" name="import"/>Скопировать в аккаунт гостевой прогресс, настройки, переписку и финансовые записи с этого устройства</label>
          </>:<p>Гостевые записи хранятся отдельно в этом браузере.</p>}
          <button disabled={busy} className="primary-button">{busy?"Подожди…":titles[mode]}<ArrowRight size={18}/></button>
        </form>
        <button className="m-text" disabled={busy} onClick={()=>change(signup?"login":"register")}>{signup?"Уже есть аккаунт? Войти":"Создать аккаунт"}</button>
      </>:offline)}
      {(mode==="logout"||mode==="delete") && <form className="m-stack" onSubmit={submit}>
        <p>{mode==="logout"?"На этом устройстве снова откроется гостевой профиль. Чтобы вернуться к своим записям, войди в аккаунт.":
          user?"Аккаунт, история обучения, переписка и все записи на сервере будут удалены без возможности отмены. Гостевой профиль останется в браузере.":
          "Все гостевые записи, прогресс и настройки на этом устройстве будут удалены. Это действие нельзя отменить."}</p>
        {mode==="delete" && (user?<label className="knowledge-field">Подтверди пароль<input type="password" required name="password" autoComplete="current-password"/></label>:
          <label className="m-check"><input type="checkbox" required/>Удалить гостевой профиль на этом устройстве</label>)}
        <button disabled={busy} className={mode==="delete"?"m-danger":"primary-button"}>{mode==="delete"?"Удалить безвозвратно":"Выйти"}</button>
        <button type="button" className="m-text" onClick={onClose}>Отмена</button>
      </form>}
      {mode==="feedback" && (thanks?<p role="status">Спасибо! Отзыв сохранён на сервере WIND.</p>:<form className="m-stack" onSubmit={submit}>
        <label className="knowledge-field">Что стоит улучшить?<textarea name="text" required rows={5} maxLength={2000}
          placeholder="Опиши ситуацию без личных и банковских данных"/></label>
        {hasServer()?<button className="primary-button" disabled={busy}>Отправить отзыв</button>:<>
          <p>В гостевой сборке можно скопировать отзыв и передать его команде проекта.</p>
          <button type="button" className="outline-button" onClick={e=>{
            const text=String(new FormData(e.currentTarget.form!).get("text")).trim();
            if(text) void run(async()=>{await navigator.clipboard.writeText(text);setCopied(true)});
          }}>{copied?"Скопировано":"Скопировать отзыв"}</button></>}
      </form>)}
      {mode==="premium" && <>
        <div className="m-pass"><div><Sparkles size={24}/><strong>{session.price} ₽ <small>в месяц</small></strong></div><WindCharacter emotion="celebrate" gesture="wave"/></div>
        {sub.premium?<><p role="status">Тестовый Premium активен до {new Date(sub.until!).toLocaleDateString("ru-RU")}. Реальных списаний нет.</p>
          {sub.renew?<button className="outline-button" disabled={busy} onClick={()=>subscription("cancel")}>Отключить автопродление</button>:<p>Автопродление отключено. При переходе на Free твои записи останутся доступны.</p>}
        </>:<>
          <ul className="m-benefits">{["20 дополнительных квестов практикума и 60 заданий","Ещё две игры — «Хочу или надо» и «Путь к финансовой цели»",
            "Настройка характера WIND и расширенная история чата","Подробный анализ расходов и привычек",...(session.ai?["Увеличенный лимит обращений к ИИ"]:[])].map(item=><li key={item}><Check size={18}/>{item}</li>)}</ul>
          <p>В Free доступны 120 уроков образовательной базы, 5 вводных квестов практикума, симулятор «Доживи до зарплаты» и весь твой финансовый журнал.</p>
          {!hasServer()?offline:!user?<button className="primary-button" onClick={()=>change("login")}>Войти для заявки</button>:<>
            {sub.requested?<p role="status" className="m-response">Заявка на Premium сохранена. Списаний нет.</p>:
              <button disabled={busy} className="primary-button" onClick={()=>subscription("request")}>Оставить заявку без оплаты</button>}
            {session.testPayments&&<details className="m-sandbox">
              <summary>Тестовая подписка</summary><p>Учебная проверка на месяц. Реальные деньги не списываются.</p>
              <label className="m-check"><input type="checkbox" checked={renew} onChange={e=>setRenew(e.target.checked)}/>Продлевать тестовый доступ каждый месяц</label>
              <button disabled={busy} className="outline-button" onClick={()=>subscription("checkout")}><ShieldCheck size={18}/>Активировать тестовый Premium</button>
            </details>}
          </>}
        </>}
        <button className="m-text" onClick={onClose}>{sub.premium?"Вернуться в приложение":"Продолжить бесплатно"}</button>
      </>}
      {error&&<p role="alert" className="m-error">{error}</p>}
    </div>
  </DialogSheet>;
}
