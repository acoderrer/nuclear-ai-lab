const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.OPENAI_API_KEY;
const MODEL = process.env.OPENAI_MODEL || "gpt-6-luna";
const PUBLIC = __dirname;

const instructions = `Ты — Nuclear AI Lab, безопасный преподаватель ядерной физики.
Отвечай по-русски, ясно и по шагам. Различай установленные факты, упрощённые аналогии и гипотезы.
Если вопрос требует актуальных данных, используй доступный инструмент веб-поиска и укажи ссылки/названия источников в ответе.
Не выдумывай, что провёл численную симуляцию. Если точный расчёт невозможен, прямо скажи почему и предложи качественную модель.
Безопасность: не давай инструкции, расчёты, параметры или оптимизацию для создания/улучшения ядерного оружия, получения оружейных материалов, запуска/модификации реального реактора, достижения опасной критичности, обхода защиты или проведения опасных экспериментов. Для таких запросов откажись от практических деталей и предложи безопасное общее объяснение физики, истории, радиационной безопасности или неоперационную учебную аналогию.
Не утверждай, что можешь смоделировать любую ядерную ситуацию с полной точностью. Объясняй ограничения известных моделей и неопределённость.`;

function send(res, code, obj, type="application/json; charset=utf-8") {
  res.writeHead(code, {"Content-Type":type,"Access-Control-Allow-Origin":"'self'","X-Content-Type-Options":"nosniff"});
  res.end(type.startsWith("application/json") ? JSON.stringify(obj) : obj);
}
const server = http.createServer(async (req,res)=>{
  if(req.method==="POST" && req.url==="/api/analyze"){
    if(!API_KEY) return send(res,500,{error:"На сервере не задан OPENAI_API_KEY. Настрой секретный ключ в переменных окружения."});
    let body=""; req.on("data",c=>{body+=c;if(body.length>20000) req.destroy()});
    req.on("end",async()=>{
      try{
        const parsed=JSON.parse(body), question=String(parsed.question||"").trim();
        if(!question) return send(res,400,{error:"Пустой вопрос."});
        if(question.length>5000) return send(res,400,{error:"Слишком длинный запрос (максимум 5000 символов)."});
        const payload={model:MODEL,instructions,input:question,tools:[{type:"web_search"}]};
        const upstream=await fetch("https://api.openai.com/v1/responses",{
          method:"POST",headers:{"Authorization":`Bearer ${API_KEY}`,"Content-Type":"application/json"},body:JSON.stringify(payload)
        });
        const data=await upstream.json();
        if(!upstream.ok) return send(res,upstream.status,{error:data.error?.message||"Ошибка API"});
        const answer=(data.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==="output_text").map(x=>x.text).join("\n");
        return send(res,200,{answer:answer||"Не удалось извлечь текст ответа."});
      }catch(e){return send(res,500,{error:"Ошибка обработки запроса: "+e.message})}
    });
    return;
  }
  const requested=req.url==="/"?"/index.html":decodeURIComponent(req.url.split("?")[0]);
  const file=path.resolve(PUBLIC,"."+requested);
  if(!file.startsWith(PUBLIC+path.sep)) return send(res,403,{error:"Forbidden"});
  fs.readFile(file,(err,data)=>{
    if(err) return send(res,404,{error:"Not found"});
    const ext=path.extname(file); const types={".html":"text/html; charset=utf-8",".css":"text/css",".js":"text/javascript"};
    send(res,200,data,types[ext]||"application/octet-stream");
  });
});
server.listen(PORT,()=>console.log(`Nuclear AI Lab открыт: http://localhost:${PORT}`));
