
    /* =============== Chart Defaults =============== */
    Chart.defaults.font.family = 'Poppins, system-ui, -apple-system, Segoe UI, Roboto';
    Chart.defaults.color = '#c9e4ff';

    /* ===== Helpers de cor/gradiente ===== */
    function shade(hex, pct){
      let c = (hex||'').replace('#',''); if (c.length===3) c=c.split('').map(x=>x+x).join('');
      if(!c) return 'rgba(255,255,255,.6)';
      const n = parseInt(c,16); let r=n>>16, g=(n>>8)&255, b=n&255;
      r = Math.min(255, Math.max(0, r + pct*255));
      g = Math.min(255, Math.max(0, g + pct*255));
      b = Math.min(255, Math.max(0, b + pct*255));
      return `rgb(${r|0},${g|0},${b|0})`;
    }
    function buildLinearGradients(chart, baseColors){
      const {ctx, chartArea} = chart; if (!chartArea) return baseColors;
      const {top, bottom} = chartArea;
      return baseColors.map(col=>{
        const grad = ctx.createLinearGradient(0, top, 0, bottom);
        grad.addColorStop(0.00, shade(col, +0.35));
        grad.addColorStop(0.50, col);
        grad.addColorStop(1.00, shade(col, -0.20));
        return grad;
      });
    }

    /* ===== Donut: Gradiente + Lustre + Texto Central ===== */
    const donutGradientPlugin = {
      id: 'donutGradient',
      beforeDatasetsDraw(chart, args, opts){
        const ds = chart.data?.datasets?.[0]; if (!ds || !chart.chartArea) return;
        const base = opts?.baseColors || ds.backgroundColor;
        ds.backgroundColor = buildLinearGradients(chart, base);
      }
    };
    const donutLustrePlugin = {
      id: 'donutLustre',
      afterDatasetsDraw(chart){
        const meta = chart.getDatasetMeta(0);
        if (!meta || !meta.data?.length) return;
        const arc0 = meta.data[0];
        const {ctx} = chart;
        const cx = arc0.x, cy = arc0.y, ir = arc0.innerRadius, or = arc0.outerRadius;

        ctx.save();
        // Clip anel
        ctx.beginPath(); ctx.arc(cx, cy, or, 0, Math.PI*2);
        ctx.arc(cx, cy, ir, 0, Math.PI*2, true);
        ctx.clip();

        // Lustre superior
        const gloss = ctx.createRadialGradient(cx - or*0.35, cy - or*0.45, ir*0.2, cx - or*0.35, cy - or*0.45, or);
        gloss.addColorStop(0.00, 'rgba(255,255,255,0.55)');
        gloss.addColorStop(0.15, 'rgba(255,255,255,0.35)');
        gloss.addColorStop(0.35, 'rgba(255,255,255,0.12)');
        gloss.addColorStop(1.00, 'rgba(255,255,255,0.00)');
        ctx.fillStyle = gloss; ctx.fillRect(cx - or, cy - or, or*2, or*2);

        // Sombra interna embaixo
        const innerShade = ctx.createLinearGradient(cx, cy + ir*0.6, cx, cy + or);
        innerShade.addColorStop(0, 'rgba(0,0,0,0.00)');
        innerShade.addColorStop(1, 'rgba(0,0,0,0.18)');
        ctx.fillStyle = innerShade; ctx.fillRect(cx - or, cy - or, or*2, or*2);
        ctx.restore();

        // Bordas sutis
        ctx.save();
        ctx.beginPath(); ctx.arc(cx, cy, or - .5, 0, Math.PI*2);
        const edge = ctx.createLinearGradient(cx - or, cy - or, cx + or, cy + or);
        edge.addColorStop(0, 'rgba(255,255,255,0.25)');
        edge.addColorStop(0.5, 'rgba(255,255,255,0.06)');
        edge.addColorStop(1, 'rgba(0,0,0,0.12)');
        ctx.lineWidth = 1.5; ctx.strokeStyle = edge; ctx.stroke();

        ctx.beginPath(); ctx.arc(cx, cy, ir + .5, 0, Math.PI*2);
        ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.restore();
      }
    };
    const centerTextPlugin = {
      id:'centerText',
      afterDraw(chart){
        const ds = chart.data?.datasets?.[0]; if(!ds) return;
        const total = (ds.data||[]).reduce((a,b)=>a+b,0);
        const {ctx, chartArea} = chart; if(!chartArea) return;
        const x = (chartArea.left + chartArea.right)/2;
        const y = (chartArea.top + chartArea.bottom)/2;
        ctx.save();
        ctx.textAlign='center'; ctx.textBaseline='middle';
        ctx.fillStyle='#dbeafe'; ctx.font='600 13px Poppins';
        ctx.fillText('Total', x, y-11);
        ctx.fillStyle='#fff'; ctx.shadowColor='rgba(124,58,237,.6)'; ctx.shadowBlur=18;
        ctx.font='800 22px Poppins';
        ctx.fillText(total, x, y+10);
        ctx.restore();
      }
    };

    /* ===== Barras: Gradiente + Glow ===== */
    const barGradientGlowPlugin = {
      id:'barGlow',
      beforeDatasetsDraw(chart){
        if (chart.config.type !== 'bar') return;
        const ds = chart.data?.datasets?.[0]; if (!ds || !chart.chartArea) return;
        const base = ds.backgroundColor || ['#48c774', '#ffdd57', '#f14668'];
        const grads = buildLinearGradients(chart, base);
        ds.backgroundColor = grads;
        const {ctx} = chart; ctx.save();
        ctx.shadowColor = 'rgba(124,58,237,.35)';
        ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
      },
      afterDatasetsDraw(chart){ if (chart.config.type!=='bar') return; chart.ctx.restore(); }
    };

    /* =============== App State =============== */
    let boletos = []; let editandoIndex = -1;
    let chartStatus = null; let chartValores = null;
    let alertasVisiveis = false; let storageAvailable = false;

    /* =============== Utils / Storage =============== */
    function testarLocalStorage(){
      try{ const t='__teste_storage__'; localStorage.setItem(t,t); localStorage.removeItem(t); storageAvailable=true; return true; }
      catch(e){ storageAvailable=false; mostrarErro('LocalStorage não está disponível. Os dados não serão salvos.'); return false; }
    }
    function mostrarErro(msg){ const banner=document.getElementById('errorBanner'); const m=document.getElementById('errorMessage'); m.textContent=msg; banner.style.display='block'; setTimeout(()=>banner.style.display='none', 9000); }
    function mudarAba(aba){
      document.querySelectorAll('.tab-content').forEach(t=>t.style.display='none');
      document.querySelectorAll('.tabs li').forEach(li=>li.classList.remove('is-active'));
      const tab = document.getElementById(`tab-${aba}`); if (tab) tab.style.display='block';
      const li = document.querySelector(`[data-tab="${aba}"]`); if (li) li.classList.add('is-active');
      if (aba==='dashboard') setTimeout(atualizarDashboard, 100);
    }
    function toggleAlertas(){ alertasVisiveis=!alertasVisiveis; const p=document.getElementById('alertasPanel'); if(p) p.style.display=alertasVisiveis?'block':'none'; }
    function togglePrintDropdown(){ const d=document.getElementById('printDropdown'); if(d) d.classList.toggle('is-active'); }
    document.addEventListener('click', e=>{ const d=document.getElementById('printDropdown'); if(d && !e.target.closest('#printDropdown')) d.classList.remove('is-active'); });

    function criarDataLocal(s){ if(!s) return null; const p=s.split('-'); return new Date(parseInt(p[0]), parseInt(p[1])-1, parseInt(p[2]), 0,0,0,0); }
    function formatarMoeda(v){ try{ return new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(v);}catch(e){ return `R$ ${parseFloat(v).toFixed(2)}`; } }
    function formatarData(d){ if(!d) return '-'; try{ const o=criarDataLocal(d); return o?o.toLocaleDateString('pt-BR'):d; }catch(e){ return d; } }

    function getStatusBoleto(b){
      if (b.dataPagamento) return { texto:'Pago', classe:'is-success', icone:'fa-check-circle' };
      const hoje=new Date(); hoje.setHours(0,0,0,0);
      const v=criarDataLocal(b.dataVencimento);
      if (!v) return { texto:'Pendente', classe:'is-warning', icone:'fa-clock' };
      if (v < hoje) return { texto:'Vencido', classe:'is-danger', icone:'fa-exclamation-circle' };
      return { texto:'Pendente', classe:'is-warning', icone:'fa-clock' };
    }

    function salvarBoletos(){
      if(!storageAvailable) return;
      try{ localStorage.setItem('boletos', JSON.stringify(boletos)); } catch(e){ mostrarErro('Erro ao salvar os dados.'); }
    }
    function carregarBoletos(){
      if(!testarLocalStorage()){ boletos=[]; renderizarBoletos(); atualizarDashboard(); verificarAlertas(); return; }
      try{
        const dados=localStorage.getItem('boletos');
        boletos = dados? JSON.parse(dados).map(b=>({...b, statusBoleto:b.statusBoleto||'recebido'})) : [];
      }catch(e){ boletos=[]; mostrarErro('Erro ao carregar dados salvos.'); }
      renderizarBoletos(); atualizarDashboard(); verificarAlertas();
    }

    /* =============== Print / Export =============== */
    function imprimirBoletos(periodo){
      const dropdown=document.getElementById('printDropdown'); if(dropdown) dropdown.classList.remove('is-active');
      const hoje=new Date(); hoje.setHours(0,0,0,0);
      let arr=[]; let texto='';
      switch(periodo){
        case 'hoje': arr=boletos.filter(b=>{ const v=criarDataLocal(b.dataVencimento); return v && v.toDateString()===hoje.toDateString();}); texto='Boletos que vencem HOJE'; break;
        case 'semana': const f=new Date(hoje); f.setDate(hoje.getDate()+7); arr=boletos.filter(b=>{ const v=criarDataLocal(b.dataVencimento); return v && v>=hoje && v<=f;}); texto='Boletos desta SEMANA'; break;
        case 'mes': const iM=new Date(hoje.getFullYear(),hoje.getMonth(),1), fM=new Date(hoje.getFullYear(),hoje.getMonth()+1,0); arr=boletos.filter(b=>{ const v=criarDataLocal(b.dataVencimento); return v && v>=iM && v<=fM;}); texto='Boletos deste MÊS'; break;
        case 'todos': arr=[...boletos]; texto='TODOS os boletos'; break;
      }
      if(arr.length===0){ alert('Nenhum boleto encontrado para o período selecionado!'); return; }
      const period=document.getElementById('printPeriodo'); const dataEl=document.getElementById('printData'); const rodape=document.getElementById('printDataRodape');
      const dataFmt=hoje.toLocaleDateString('pt-BR',{ day:'2-digit', month:'long', year:'numeric', hour:'2-digit', minute:'2-digit' });
      if(period) period.textContent = texto; if(dataEl) dataEl.textContent = `Gerado em: ${dataFmt}`; if(rodape) rodape.textContent=dataFmt;

      const original=document.getElementById('listaBoletos').innerHTML;
      renderizarBoletosParaImpressao(arr);
      setTimeout(()=>{ window.print(); setTimeout(()=>{ document.getElementById('listaBoletos').innerHTML=original; }, 120); }, 400);
    }
    function exportarCSV(){
      if(boletos.length===0){ alert('Não há boletos para exportar!'); return; }
      try{
        const csv = [
          ['Empresa','Valor','Data Vencimento','Data Pagamento','Status Boleto','Status'],
          ...boletos.map(b=>[ b.empresa, (parseFloat(b.valor)||0).toFixed(2).replace('.',','), b.dataVencimento, b.dataPagamento||'', b.statusBoleto||'recebido', getStatusBoleto(b).texto ])
        ].map(r=>r.join(';')).join('\n');
        const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8;'}); const link=document.createElement('a'); const url=URL.createObjectURL(blob);
        link.href=url; link.download=`boletos_${new Date().toISOString().split('T')[0]}.csv`; document.body.appendChild(link); link.click(); document.body.removeChild(link); URL.revokeObjectURL(url);
      }catch(e){ alert('Erro ao exportar CSV.'); }
    }
    function exportarExcel(){
      if(boletos.length===0){ alert('Não há boletos para exportar!'); return; }
      try{
        const dados = boletos.map(b=>({ 'Empresa':b.empresa, 'Valor':parseFloat(b.valor)||0, 'Data Vencimento':b.dataVencimento, 'Data Pagamento':b.dataPagamento||'', 'Status Boleto':b.statusBoleto||'recebido', 'Status':getStatusBoleto(b).texto }));
        const ws=XLSX.utils.json_to_sheet(dados); const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Boletos'); XLSX.writeFile(wb, `boletos_${new Date().toISOString().split('T')[0]}.xlsx`);
      }catch(e){ alert('Erro ao exportar Excel.'); }
    }

    /* =============== Render / Alertas =============== */
    function renderizarBoletosParaImpressao(arr){
      const lista=document.getElementById('listaBoletos'); if(!lista) return;
      lista.innerHTML = arr.map((boleto)=>{
        const st=getStatusBoleto(boleto);
        let c=''; if(boleto.dataPagamento) c='boleto-pago'; else if(st.texto==='Vencido') c='boleto-vencido'; else if(boleto.statusBoleto==='aguardando') c='boleto-aguardando';
        const stTxt = boleto.statusBoleto==='aguardando' ? '<span class="tag is-light is-small ml-2"><i class="fas fa-hourglass-half mr-1"></i> Aguardando</span>' : '';
        return `
        <div class="box boleto-item electric electric-compact ${c} mb-3">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:1rem; flex-wrap:wrap;">
            <div style="flex:1; min-width:250px;">
              <div style="display:flex; align-items:center; gap:.5rem; margin-bottom:1rem;">
                <span class="tag ${st.classe} status-badge"><i class="fas ${st.icone}"></i> ${st.texto}</span>
                ${stTxt}
              </div>
              <div class="boleto-info">
                <div class="boleto-campo"><strong>EMPRESA</strong><span>${boleto.empresa}</span></div>
                <div class="boleto-campo"><strong>VALOR</strong><span class="has-text-weight-bold">${formatarMoeda(boleto.valor)}</span></div>
                <div class="boleto-campo"><strong>VENCIMENTO</strong><span>${formatarData(boleto.dataVencimento)}</span></div>
                ${boleto.dataPagamento?`<div class="boleto-campo"><strong>PAGAMENTO</strong><span class="has-text-success">${formatarData(boleto.dataPagamento)}</span></div>`:''}
              </div>
            </div>
          </div>
        </div>`;
      }).join('');
    }

    function verificarAlertas(){
      const hoje=new Date(); hoje.setHours(0,0,0,0);
      const alertas=[];
      boletos.forEach((b,idx)=>{
        if (b.dataPagamento) return;
        const v=criarDataLocal(b.dataVencimento); if(!v) return;
        const diff = Math.ceil((v - hoje)/(1000*60*60*24));
        if (diff===0) alertas.push({tipo:'critico', icone:'fa-exclamation-circle', mensagem:`<strong>${b.empresa}</strong> - Vence HOJE!`, valor:formatarMoeda(b.valor), index:idx});
        else if (diff===1) alertas.push({tipo:'urgente', icone:'fa-clock', mensagem:`<strong>${b.empresa}</strong> - Vence AMANHÃ!`, valor:formatarMoeda(b.valor), index:idx});
        else if (diff===2) alertas.push({tipo:'aviso', icone:'fa-bell', mensagem:`<strong>${b.empresa}</strong> - Vence em 2 dias`, valor:formatarMoeda(b.valor), index:idx});
        else if (diff<0){ const d=Math.abs(diff); alertas.push({tipo:'vencido', icone:'fa-times-circle', mensagem:`<strong>${b.empresa}</strong> - Vencido há ${d} ${d===1?'dia':'dias'}`, valor:formatarMoeda(b.valor), index:idx}); }
      });

      const badge=document.getElementById('notificationCount');
      const lista=document.getElementById('listaAlertas');
      if(alertas.length>0){
        if(badge){ badge.textContent=alertas.length; badge.style.display='block'; }
        if(lista){
          lista.innerHTML = alertas.map(a=>{
            const crit = (a.tipo==='critico' || a.tipo==='vencido') ? 'alerta-critico' : '';
            return `<div class="alerta-item ${crit}">
              <i class="fas ${a.icone}"></i>
              <div style="flex:1;"><p>${a.mensagem}</p><p class="has-text-weight-bold">${a.valor}</p></div>
              <button class="button is-small is-info" onclick="editarBoletoDoAlerta(${a.index})"><span class="icon"><i class="fas fa-edit"></i></span></button>
            </div>`;
          }).join('');
        }
      }else{
        if(badge) badge.style.display='none';
        if(lista) lista.innerHTML = '<p class="has-text-centered" style="color:#9fb3c8">Nenhum alerta no momento! 🎉</p>';
      }
    }

    function renderizarBoletos(){
      const lista=document.getElementById('listaBoletos'); const total=document.getElementById('totalBoletos'); if(!lista||!total) return;
      total.textContent = `${boletos.length} ${boletos.length===1?'boleto':'boletos'}`;
      if(boletos.length===0){
        lista.innerHTML = `<div class="empty-state"><i class="fas fa-inbox"></i><p class="subtitle">Nenhum boleto cadastrado</p><p>Adicione seu primeiro boleto ou importe um arquivo</p></div>`;
        return;
      }
      lista.innerHTML = boletos.map((b,idx)=>{
        const st=getStatusBoleto(b);
        let c=''; if(b.dataPagamento) c='boleto-pago'; else if(st.texto==='Vencido') c='boleto-vencido'; else if(b.statusBoleto==='aguardando') c='boleto-aguardando';
        else{ const hoje=new Date(); hoje.setHours(0,0,0,0); const v=criarDataLocal(b.dataVencimento); if(v){ const d=Math.ceil((v-hoje)/(1000*60*60*24)); if(d<=2 && d>=0) c='boleto-alerta'; } }
        const stTxt = b.statusBoleto==='aguardando' ? '<span class="tag is-light is-small ml-2"><i class="fas fa-hourglass-half mr-1"></i> Aguardando</span>' : '';
        return `
        <div class="box boleto-item electric electric-compact ${c} mb-3">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:1rem; flex-wrap:wrap;">
            <div style="flex:1; min-width:250px;">
              <div style="display:flex; align-items:center; gap:.5rem; margin-bottom:1rem;">
                <span class="tag ${st.classe} status-badge"><i class="fas ${st.icone}"></i> ${st.texto}</span>
                ${stTxt}
              </div>
              <div class="boleto-info">
                <div class="boleto-campo"><strong>EMPRESA</strong><span>${b.empresa}</span></div>
                <div class="boleto-campo"><strong>VALOR</strong><span class="has-text-weight-bold">${formatarMoeda(b.valor)}</span></div>
                <div class="boleto-campo"><strong>VENCIMENTO</strong><span>${formatarData(b.dataVencimento)}</span></div>
                ${b.dataPagamento?`<div class="boleto-campo"><strong>PAGAMENTO</strong><span class="has-text-success">${formatarData(b.dataPagamento)}</span></div>`:''}
              </div>
            </div>
            <div class="boleto-actions no-print">
              <button class="button is-info is-small" onclick="editarBoletoNaLista(${idx})" title="Editar"><span class="icon"><i class="fas fa-edit"></i></span></button>
              <button class="button is-danger is-small" onclick="excluirBoleto(${idx})" title="Excluir"><span class="icon"><i class="fas fa-trash"></i></span></button>
            </div>
          </div>
        </div>`;
      }).join('');
    }

    function editarBoletoDoAlerta(index){ toggleAlertas(); mudarAba('cadastro'); editarBoleto(index); }
    function editarBoletoNaLista(index){ mudarAba('cadastro'); editarBoleto(index); }
    function editarBoleto(index){
      editandoIndex=index; const b=boletos[index];
      const campos={ editIndex:index, empresa:b.empresa, valor:b.valor, dataVencimento:b.dataVencimento, dataPagamento:b.dataPagamento||'', statusBoleto:b.statusBoleto||'recebido' };
      Object.keys(campos).forEach(k=>{ const el=document.getElementById(k); if(el) el.value=campos[k]; });
      const ft=document.getElementById('formTitle'), bt=document.getElementById('btnText'), cb=document.getElementById('cancelEditBtn');
      if(ft) ft.textContent='Editar Boleto'; if(bt) bt.textContent='Atualizar Boleto'; if(cb) cb.style.display='block';
      const form=document.getElementById('boletoForm'); if(form) form.scrollIntoView({behavior:'smooth'});
    }
    function cancelarEdicao(){
      editandoIndex=-1; const ei=document.getElementById('editIndex'); if(ei) ei.value='-1';
      const form=document.getElementById('boletoForm'); if(form) form.reset();
      const ft=document.getElementById('formTitle'), bt=document.getElementById('btnText'), cb=document.getElementById('cancelEditBtn');
      if(ft) ft.textContent='Adicionar Novo Boleto'; if(bt) bt.textContent='Salvar Boleto'; if(cb) cb.style.display='none';
    }
    function excluirBoleto(index){
      if(confirm('Deseja realmente excluir este boleto?')){
        boletos.splice(index,1); salvarBoletos(); renderizarBoletos(); atualizarDashboard(); verificarAlertas();
      }
    }

    /* =============== Charts =============== */
    function atualizarDashboard(){
      let totalPagos=0, totalPendentes=0, totalVencidos=0, countPagos=0, countPendentes=0, countVencidos=0;
      boletos.forEach(b=>{
        const s=getStatusBoleto(b); const v=parseFloat(b.valor)||0;
        if(s.texto==='Pago'){ totalPagos+=v; countPagos++; }
        else if(s.texto==='Vencido'){ totalVencidos+=v; countVencidos++; }
        else{ totalPendentes+=v; countPendentes++; }
      });

      const t=document.getElementById('metricTotal'), pg=document.getElementById('metricPagos'), pd=document.getElementById('metricPendentes'), vc=document.getElementById('metricVencidos');
      if(t) t.textContent=boletos.length;
      if(pg) pg.textContent=formatarMoeda(totalPagos);
      if(pd) pd.textContent=formatarMoeda(totalPendentes);
      if(vc) vc.textContent=formatarMoeda(totalVencidos);

      atualizarGraficos(countPagos, countPendentes, countVencidos, totalPagos, totalPendentes, totalVencidos);
    }

    function atualizarGraficos(countPagos, countPendentes, countVencidos, totalPagos, totalPendentes, totalVencidos){
      try{
        const c1=document.getElementById('chartStatus'); if(!c1) return;
        const ctx1=c1.getContext('2d'); if(!ctx1) return;
        if(chartStatus){ chartStatus.destroy(); chartStatus=null; }

        chartStatus = new Chart(ctx1, {
          type: 'doughnut',
          data: {
            labels: ['Pagos', 'Pendentes', 'Vencidos'],
            datasets: [{
              data: [countPagos, countPendentes, countVencidos],
              backgroundColor: ['#48c774', '#ffdd57', '#f14668'],
              borderWidth: 0,
              spacing: 3,
              hoverOffset: 10
            }]
          },
          options: {
            responsive: true, maintainAspectRatio:false, cutout:'68%',
            plugins:{
              legend:{ position:'bottom', labels:{ color:'#eaf6ff' } },
              tooltip:{ callbacks:{ label:(ctx)=>{ const tot=ctx.dataset.data.reduce((a,b)=>a+b,0)||1; const v=ctx.parsed||0; const p=(v*100/tot).toFixed(1).replace('.',','); return `${ctx.label}: ${v} (${p}%)`; } } },
              donutGradient:{ baseColors:['#48c774','#ffdd57','#f14668'] }
            },
            animation:{ animateRotate:true, duration:1200, easing:'easeOutCubic' }
          },
          plugins:[donutGradientPlugin, donutLustrePlugin, centerTextPlugin]
        });

        const c2=document.getElementById('chartValores'); if(!c2) return;
        const ctx2=c2.getContext('2d'); if(!ctx2) return;
        if(chartValores){ chartValores.destroy(); chartValores=null; }

        chartValores = new Chart(ctx2, {
          type: 'bar',
          data:{
            labels: ['Pagos', 'Pendentes', 'Vencidos'],
            datasets:[{
              label:'Valor Total (R$)',
              data:[totalPagos, totalPendentes, totalVencidos],
              backgroundColor: ['#48c774', '#ffdd57', '#f14668'],
              borderRadius: 8,
              borderSkipped:false
            }]
          },
          options:{
            responsive:true, maintainAspectRatio:false,
            plugins:{ legend:{ display:false } },
            scales:{
              x:{ grid:{ color:'rgba(148,163,184,.12)' }, ticks:{ color:'#dbeafe' } },
              y:{ beginAtZero:true, grid:{ color:'rgba(148,163,184,.12)' }, ticks:{ color:'#dbeafe', callback:(v)=>'R$ '+Number(v).toFixed(2) } }
            }
          },
          plugins:[barGradientGlowPlugin]
        });

      }catch(e){ console.error('Erro ao atualizar gráficos:', e); }
    }

    /* =============== Import/Export =============== */
    function importarCSV(event){
      const file=event.target.files[0]; if(!file) return;
      const reader=new FileReader();
      reader.onload=function(e){
        try{
          const text=e.target.result; const lines=text.split('\n'); const novos=[];
          for(let i=1;i<lines.length;i++){ if(!lines[i].trim()) continue;
            const v=lines[i].split(';'); if(v.length>=3){
              novos.push({ empresa:v[0].trim(), valor: parseFloat(v[1].replace(',','.'))||0, dataVencimento:v[2].trim(), dataPagamento: v[3]?v[3].trim():null, statusBoleto: v[4]?v[4].trim():'recebido' });
            }
          }
          if(novos.length>0 && confirm(`Importar ${novos.length} boletos? Isso irá adicionar aos boletos existentes.`)){
            boletos.push(...novos); salvarBoletos(); renderizarBoletos(); atualizarDashboard(); verificarAlertas(); alert(`✅ ${novos.length} boletos importados com sucesso!`);
          }
        }catch(err){ alert('❌ Erro ao importar CSV: '+err.message); }
        event.target.value='';
      };
      reader.onerror=()=>{ alert('Erro ao ler o arquivo CSV.'); event.target.value=''; };
      reader.readAsText(file);
    }
    function importarExcel(event){
      const file=event.target.files[0]; if(!file) return;
      const reader=new FileReader();
      reader.onload=function(e){
        try{
          const data=new Uint8Array(e.target.result); const wb=XLSX.read(data,{type:'array'}); const sh=wb.Sheets[wb.SheetNames[0]];
          const json=XLSX.utils.sheet_to_json(sh);
          const novos=json.map(r=>({ empresa:r.Empresa||r.empresa||'', valor:parseFloat(r.Valor||r.valor||0), dataVencimento:r['Data Vencimento']||r.dataVencimento||r['Data_Vencimento']||'', dataPagamento:r['Data Pagamento']||r.dataPagamento||r['Data_Pagamento']||null, statusBoleto:r['Status Boleto']||r.statusBoleto||r['Status_Boleto']||'recebido' }));
          if(novos.length>0 && confirm(`Importar ${novos.length} boletos? Isso irá adicionar aos boletos existentes.`)){
            boletos.push(...novos); salvarBoletos(); renderizarBoletos(); atualizarDashboard(); verificarAlertas(); alert(`✅ ${novos.length} boletos importados com sucesso!`);
          }
        }catch(err){ alert('❌ Erro ao importar Excel: '+err.message); }
        event.target.value='';
      };
      reader.onerror=()=>{ alert('Erro ao ler o arquivo Excel.'); event.target.value=''; };
      reader.readAsArrayBuffer(file);
    }

    /* =============== Form =============== */
    const form = document.getElementById('boletoForm');
    if(form){
      form.addEventListener('submit', function(e){
        e.preventDefault();
        const novo={ empresa:document.getElementById('empresa').value, valor:parseFloat(document.getElementById('valor').value)||0, dataVencimento:document.getElementById('dataVencimento').value, dataPagamento:document.getElementById('dataPagamento').value||null, statusBoleto:document.getElementById('statusBoleto').value };
        const idx=parseInt(document.getElementById('editIndex').value);
        if(idx>=0 && idx<boletos.length) boletos[idx]=novo; else boletos.push(novo);
        salvarBoletos(); renderizarBoletos(); atualizarDashboard(); verificarAlertas(); cancelarEdicao();
        const btn=this.querySelector('button[type="submit"]'); if(btn){ const t=btn.innerHTML; btn.innerHTML='<span class="icon"><i class="fas fa-check"></i></span><span>Salvo!</span>'; btn.classList.add('is-success'); setTimeout(()=>{ btn.innerHTML=t; btn.classList.remove('is-success'); }, 1800); }
      });
    }

    /* =============== Boot =============== */
    if(document.readyState==='loading'){ document.addEventListener('DOMContentLoaded', carregarBoletos); } else { carregarBoletos(); }
    setInterval(verificarAlertas, 60000);
  