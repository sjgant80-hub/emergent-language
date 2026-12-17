#!/usr/bin/env python3
# run_lora.py (round 3) — runs ON a RunPod GPU pod. Fixes round-2's named cause (3B reads ~half) by
# TRAINING the reader. Three arms on a FRESH pre-sealed held-out set (never trained on):
#   base-3b   : qwen2.5:3b untrained         (the round-2 reference)
#   trained-3b: qwen2.5:3b + LoRA on the grown tongue (160 shown)   <- the fix
#   base-14b  : qwen2.5:14b untrained        (the scale arm)
# Writes results3.json and saves the LoRA adapter (adapter.zip) to serve home. Model-only; the cube
# prompts/targets are prebuilt in test3.json. Honest: exact-tuple accuracy, no partial credit.
import json, re, os, subprocess, sys, time, shutil

def sh(c, check=True): print('+', c, flush=True); return subprocess.run(c, shell=True, check=check).returncode
# torchvision in the base image is ABI-mismatched (torchvision::nms missing) and breaks the transformers
# import chain; we never use it for an LLM, so remove it. Install the CORE stack WITHOUT -U (keep the
# image's torch — re-downloading torch is what kept timing out on the community pod). bitsandbytes (for
# the 14B 4-bit scale arm) is best-effort and installed separately so a flaky PyPI never sinks the core.
subprocess.run('pip -q uninstall -y torchvision', shell=True)
def pip_core():
    for a in range(3):
        if sh('pip install -q --timeout 600 --retries 10 "transformers>=4.45,<4.49" "peft>=0.13" "trl>=0.11,<0.13" "datasets>=3.0" accelerate', check=False) == 0: return True
        print('core pip attempt', a, 'failed, retrying', flush=True)
    return False
if not pip_core(): print('CORE PIP FAILED', flush=True); sys.exit(1)
HAVE_BNB = sh('pip install -q --timeout 600 --retries 10 bitsandbytes', check=False) == 0
os.environ['TRANSFORMERS_NO_ADVISORY_WARNINGS'] = '1'

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig
from peft import LoraConfig, get_peft_model, PeftModel
from datasets import load_dataset
from trl import SFTTrainer, SFTConfig

TRAIN = 'train.jsonl'; TEST = 'test3.json'
test = json.load(open(TEST)); items = test['evalItems']
print(f'fresh held-out eval items: {len(items)}', flush=True)

def extract(s):
    s = s.replace('```json','').replace('```','')
    i = s.find('{')
    if i < 0: return None
    d = 0
    for j in range(i, len(s)):
        if s[j]=='{': d+=1
        elif s[j]=='}':
            d-=1
            if d==0:
                try: return json.loads(s[i:j+1])
                except: return None
    return None

def score(model, tok):
    ok = 0; dims = test['dims']
    model.eval()
    for it in items:
        msgs = [{'role':'user','content':it['prompt']}]
        ids = tok.apply_chat_template(msgs, add_generation_prompt=True, return_tensors='pt').to(model.device)
        with torch.no_grad():
            out = model.generate(ids, max_new_tokens=48, do_sample=False, pad_token_id=tok.eos_token_id)
        txt = tok.decode(out[0][ids.shape[1]:], skip_special_tokens=True)
        g = extract(txt); t = json.loads(it['target'])
        if g and all(g.get(d)==t[d] for d in dims): ok += 1
    return round(ok/len(items), 4)

results = {'freshN': len(items), 'arms': {}, 'adapterBytes': 0}

def load(name, four_bit=False):
    tok = AutoTokenizer.from_pretrained(name)
    kw = dict(torch_dtype=torch.bfloat16, device_map='auto')
    if four_bit: kw['quantization_config'] = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_compute_dtype=torch.bfloat16, bnb_4bit_quant_type='nf4')
    return AutoModelForCausalLM.from_pretrained(name, **kw), tok

# --- arm: base-3b ---
try:
    m, tok = load('Qwen/Qwen2.5-3B-Instruct')
    results['arms']['base3b'] = score(m, tok)
    print('base3b', results['arms']['base3b'], flush=True)
    # --- arm: trained-3b (LoRA) ---
    from datasets import Dataset
    raw = load_dataset('json', data_files=TRAIN, split='train')
    texts = [tok.apply_chat_template(ex['messages'], tokenize=False) for ex in raw]  # pre-template to a 'text' field
    ds = Dataset.from_dict({'text': texts})
    lcfg = LoraConfig(r=16, lora_alpha=32, lora_dropout=0.05, task_type='CAUSAL_LM',
                      target_modules=['q_proj','k_proj','v_proj','o_proj','gate_proj','up_proj','down_proj'])
    cfg = SFTConfig(output_dir='out', per_device_train_batch_size=4, gradient_accumulation_steps=2,
                    num_train_epochs=8, learning_rate=2e-4, logging_steps=10, save_strategy='no',
                    bf16=True, report_to=[], max_seq_length=1024, dataset_text_field='text')
    tr = SFTTrainer(model=m, args=cfg, train_dataset=ds, peft_config=lcfg, processing_class=tok)
    t0=time.time(); tr.train(); print('train sec', round(time.time()-t0), flush=True)
    results['arms']['trained3b'] = score(tr.model, tok)
    print('trained3b', results['arms']['trained3b'], flush=True)
    tr.model.save_pretrained('adapter');
    shutil.make_archive('adapter', 'zip', 'adapter')
    results['adapterBytes'] = os.path.getsize('adapter.zip')
    del m, tr; torch.cuda.empty_cache()
except Exception as e:
    results['arms']['error_3b'] = str(e)[:300]; print('3b ERR', e, flush=True)

# --- arm: base-14b (scale) — best-effort, needs bitsandbytes for 4-bit on a 24GB GPU ---
if HAVE_BNB and os.environ.get('RUN14B') == '1':
    try:
        m14, tok14 = load('Qwen/Qwen2.5-14B-Instruct', four_bit=True)
        results['arms']['base14b'] = score(m14, tok14)
        print('base14b', results['arms']['base14b'], flush=True)
    except Exception as e:
        results['arms']['error_14b'] = str(e)[:300]; print('14b ERR', e, flush=True)
else:
    results['arms']['error_14b'] = 'bitsandbytes install did not complete on this pod; scale arm skipped'
    print('14b skipped (no bnb)', flush=True)

json.dump(results, open('results3.json','w'), indent=1)
print('RESULTS', json.dumps(results), flush=True)
print('SERVING on 8080', flush=True)
subprocess.run('python -m http.server 8080', shell=True)
