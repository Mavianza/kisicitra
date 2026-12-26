"""Uji pemfilteran lokal, inspeksi per piksel, dan PNG ekspor di Chromium."""
import argparse
import io
import os
from pathlib import Path

from PIL import Image
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]


def exercise(browser, screenshots):
    page=browser.new_page(viewport={"width":1366,"height":768})
    errors,net=[],[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("request",lambda r:net.append(r.url) if r.url.startswith(("http:","https:")) else None)
    example=page.get_by_role("button",name="Coba Contoh")
    save=page.get_by_role("button",name="Unduh PNG")
    apply=page.get_by_role("button",name="Terapkan filter")
    notice=page.get_by_role("status")
    equation=page.locator("#equation")

    def shot(name):
        if screenshots:
            page.screenshot(path=screenshots/f"{name}.png",animations="disabled")

    def png():
        with page.expect_download() as event:
            save.click()
        assert event.value.suggested_filename=="kisicitra-hasil.png"
        return event.value.path().read_bytes()

    def pixel(payload,xy):
        image=Image.open(io.BytesIO(payload))
        return image.size,image.getpixel(xy)

    page.goto((ROOT/"index.html").as_uri())
    expect(page.get_by_text("Belum ada citra")).to_be_visible()
    expect(save).to_be_disabled()
    shot("kosong")
    page.evaluate("""() => {
      window.feedback=[];
      const el=document.getElementById('notice');
      new MutationObserver(()=>window.feedback.push(el.textContent)).observe(el,{childList:true});
    }""")
    page.keyboard.press("Tab")
    expect(example).to_be_focused()
    page.keyboard.press("Enter")
    expect(equation).to_contain_text("→ 252")
    expect(page.locator("#terms td")).to_have_count(9)
    assert page.evaluate("() => window.feedback.some(x=>x.includes('Menghitung filter'))")
    shot("hasil")
    initial=png()
    assert pixel(initial,(118,50))==((240,150),(252,252,252,255))
    print("LULUS 1: kosong, alur keyboard, proses, dan PNG cocok dengan hitungan 252")

    page.locator("#preset").select_option("blur")
    apply.click()
    expect(notice).to_contain_text("Filter diterapkan")
    page.get_by_label("X",exact=True).fill("0")
    page.get_by_label("Y",exact=True).fill("0")
    page.get_by_role("button",name="Periksa").click()
    expect(equation).to_contain_text("→ 42")
    page.get_by_label("Piksel di luar tepi").select_option("zero")
    apply.click()
    expect(equation).to_contain_text("→ 19")
    assert pixel(png(),(0,0))[1]==(19,19,19,255)
    shot("tepi")
    print("LULUS 2: koordinat keyboard, perubahan aturan tepi, dan nilai sudut dari 42 menjadi 19")

    chosen=png()
    page.get_by_label("Pembagi").fill("0")
    apply.click()
    expect(notice).to_contain_text("Pembagi harus")
    assert png()==chosen
    page.get_by_label("Pembagi").fill("9")
    page.locator("#file").set_input_files({"name":"rusak.png","mimeType":"image/png","buffer":b"\x89PNG\r\n\x1a\n"})
    expect(notice).to_contain_text("Gambar tidak terbaca")
    shot("gagal")
    assert png()==chosen
    print("LULUS 3: pembagi salah dan gambar rusak mempertahankan PNG byte demi byte")

    source=io.BytesIO()
    Image.new("RGBA",(4,4),(120,120,120,255)).save(source,format="PNG")
    page.locator("#preset").select_option("identity")
    with page.expect_file_chooser() as chooser:
        page.get_by_role("button",name="Buka gambar").click()
    chooser.value.set_files({"name":"datar.png","mimeType":"image/png","buffer":source.getvalue()})
    expect(page.locator("#meta")).to_contain_text("4 × 4")
    expect(equation).to_contain_text("→ 120")
    box=page.locator("#before").bounding_box()
    page.mouse.click(box["x"]+box["width"]*0.12,box["y"]+box["height"]*0.12)
    expect(page.get_by_label("X",exact=True)).to_have_value("0")
    expect(page.get_by_label("Y",exact=True)).to_have_value("0")
    rendered=Image.open(io.BytesIO(png()))
    assert rendered.size==(4,4) and all(rendered.getpixel((x,y))==(120,120,120,255) for x in range(4) for y in range(4))
    page.set_viewport_size({"width":390,"height":844})
    assert page.locator("body").evaluate("el => el.scrollWidth === document.documentElement.clientWidth")
    assert not errors and not net,(errors,net)
    print("LULUS 4: gambar sendiri, klik piksel, identitas, dan 390 px tanpa request internet")
    page.close()


if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--screenshots",type=Path)
    args=p.parse_args()
    if args.screenshots:
        args.screenshots.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as driver:
        browser=driver.chromium.launch(executable_path=os.getenv("KISICITRA_CHROMIUM") or None,
                                       args=["--no-sandbox","--disable-dev-shm-usage"])
        try:
            exercise(browser,args.screenshots)
        finally:
            browser.close()
