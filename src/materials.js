// Counts follow the declared source paths and requested checkpoint outputs in each project.
const fileScope=$('#file-scope');
const fileExamples={
  P01:tr('The strategy team works from 39 photographs and five workbooks. The board receives six files, including a proposal, an investment memo and slides.',
         '战略咨询项目的材料里有 39 张照片和 5 份工作簿。最终向董事会交付 6 份文件，包括合作方案、投资备忘录和汇报材料。'),
  P02:tr('The refinancing project provides 17 Excel workbooks and 11 PDFs. Figures in the model must agree with the lender’s latest terms.',
         '再融资项目提供 17 份 Excel 工作簿和 11 份 PDF。财务模型中的数字要与贷款方最新确认的条款一致。'),
  P03:tr('The audit draws on 52 Excel workbooks. The team must connect each conclusion to testing evidence and flag gaps in the record.',
         '审计项目提供 52 份 Excel 工作簿。每项审计意见都要有测试证据支撑，记录有缺口时还需注明判断的局限。'),
  P04:tr('The design brief includes 48 images and two CAD drawings. When the owner changes the brief, the design team traces the effects on its earlier plans.',
         '设计材料包含 48 张图片和 2 份 CAD 图纸。业主调整风格和功能需求后，设计团队需要复核原方案，列出受影响的部分。'),
  P05:tr('Investigators trace transactions across 16 workbooks. They also submit a folder of original interview records so reviewers can check their findings.',
         '法证调查需要核对 16 份工作簿中的交易记录，并提交一个存放访谈原始记录的目录，供复核人员查证。'),
  P06:tr('The quantitative study starts from 16 CSV files and other sources. Its checkpoint submissions include seven Python scripts and 31 CSV files.',
         '量化研究的输入材料中有 16 份 CSV。各阶段要求提交的成果包括 7 份 Python 脚本和 31 份 CSV，供复核人员重现分析。'),
  P07:tr('Across 21 stages, the due diligence team submits 29 files. The final package contains three workbooks, a report, slides and a handoff note.',
         '财务尽调项目的 21 个阶段共要求提交 29 份文件。最终交付包只保留 3 份工作簿、1 份报告、1 份演示稿和 1 份交付说明。'),
  P08:tr('Thirteen PDFs are among the source records. The agent reconciles case details in the narrative and structured fields as follow-up information arrives.',
         '药品安全性报告的原始材料中有 13 份 PDF。收到随访信息后，智能体要同步核对病例叙述与结构化字段。'),
  P09:tr('This project requires 54 Word files across its stages. The final handoff contains 14 files covering policies, forms and recommendations for management.',
         '医药商业合规项目各阶段共要求提交 54 份 Word 文件。最终移交 14 份文件，涵盖制度、表单和管理层建议。'),
  P10:tr('The legal team works with 19 Word documents, among other records. At handoff, three agreements must agree with each other and the release checklist.',
         '法律项目的输入材料包括 19 份 Word 文件。最终交付时，三份协议的条款和上线检查清单需要相互一致。'),
  P11:tr('The data delivery project includes 1,017 JSONL files and 30 emails. Agents track revisions and keep each customer’s release separate from internal records.',
         '评测数据交付项目包含 1,017 份 JSONL 和 30 封邮件。智能体要追踪各批次的修订，分清每位客户的交付版本与内部记录。')
};
const allFilesText=[$('#file-count-note').textContent,$('#file-example').textContent];
const countLabel=n=>n.toLocaleString('en-US');
let displayedFiles='all';
function showFiles(){
  const id=fileScope.value,p=project(id);
  displayedFiles=id;
  $('#file-timeline').hidden=!p;
  const rows=p?[fileInventory[id]]:Object.values(fileInventory);
  const stages=p?p.subtasks:research.subtasks;
  const folders=rows.reduce((sum,r)=>sum+r.folders,0);
  for(const [field,selector,totalId] of [['inputs','.fileInputs','#file-total-in'],['checkpoints','.fileOutputs','#file-total-out']]){
    const total=rows.reduce((n,r)=>n+Object.values(r[field]).reduce((a,b)=>a+b,0),0);
    $(totalId).textContent=countLabel(total);
    for(const family of $$('.file-family')){
      let subtotal=0;
      for(const entry of $$('[data-extension]',family)){
        const n=rows.reduce((sum,r)=>sum+(r[field][entry.dataset.extension]||0),0);
        $(selector+' b',entry).textContent=countLabel(n);
        subtotal+=n;
      }
      const cell=$('summary '+selector,family);
      $('b',cell).textContent=countLabel(subtotal);
      $('i',cell).style.setProperty('--share',100*subtotal/total+'%');
    }
  }
  for(const family of $$('.file-family')){
    const empty=parent=>$$('.file-count b',parent).every(b=>b.textContent==='0');
    for(const entry of $$('[data-extension]',family))entry.hidden=empty(entry);
    family.hidden=empty($('summary',family));
  }
  const n=$('#file-total-out').textContent;
  $('#file-count-note').textContent=!p?allFilesText[0]:tr(
    stages+' checkpoints require '+n+' files'+(folders?' and '+folders+(folders===1?' folder':' folders'):'')+'.',
    stages+' 个检查点合计要求提交 '+n+' 份文件'+(folders?'和 '+folders+' 个目录':'')+'。');
  $('#file-example').textContent=p?fileExamples[id]:allFilesText[1];
}
fileScope.addEventListener('change',showFiles);
// A browser can restore form controls from session history after the initial render.
window.addEventListener('pageshow',()=>{
  if(fileScope.value!==displayedFiles)showFiles()
});
