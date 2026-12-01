// One-time editorial pass for this sample, kept explicit and reproducible.
import {readJson,writeJson,out,validatePlan} from './common.mjs';
const plan=await readJson(`${out}/plan.json`);
if(plan.editorialReview) {console.log('Sample editorial pass already applied.'); process.exit(0);}
await writeJson(`${out}/plan-generated.json`,plan);
const titles=['हर मौसम एक ही फसल?','एक खेत, बदलती फसलें','दलहनी फसलें क्यों?','फसल बदलने के फायदे','हर खेत की ज़रूरत अलग'];
plan.scenes.forEach((scene,i)=>scene.title=titles[i]);
plan.scenes[0].narration='क्या आप हर मौसम में एक ही फसल बोते हैं? मिट्टी की सेहत के लिए फसल चक्र को समझना जरूरी है।';
plan.scenes[0].labels=['एक खेत','अलग फसलें','सोच-समझकर क्रम'];
plan.scenes[3].narration='फसलों का क्रम बदलने से कुछ कीटों और बीमारियों के चक्र में रुकावट आ सकती है। इससे मिट्टी की उर्वरता बनाए रखने में भी मदद मिल सकती है।';
plan.scenes[3].labels=['कीट चक्र में रुकावट','कुछ रोगों से बचाव','उर्वरता में मदद'];
plan.scenes[4].labels=['स्थानीय मौसम','मिट्टी और पानी','विशेषज्ञ की सलाह'];
plan.editorialReview={reviewedAt:new Date().toISOString(),reviewer:'assistant',changes:['Shortened headings for mobile readability','Shortened opening narration','Qualified benefits and removed misleading pest-control-to-soil-health causal wording'],ownerApproval:'Sample generation authorized in chat; final video review pending'};
validatePlan(plan);
await writeJson(`${out}/plan.json`,plan);
console.log({characters:plan.scenes.map(s=>s.narration).join('\n').length,words:plan.scenes.map(s=>s.narration).join(' ').split(/\s+/).length,model:plan.model});
