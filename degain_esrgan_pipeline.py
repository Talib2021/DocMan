import sys
import os
import subprocess
import cv2
import torch
import fitz
from PIL import Image
from concurrent.futures import ThreadPoolExecutor, as_completed
import multiprocessing

from basicsr.archs.rrdbnet_arch import RRDBNet
from realesrgan import RealESRGANer


def convert_to_images(input_path, dpi=150):  # Reduced from 300 to 150
    """Convert PDF to images. Lower DPI = faster processing."""
    ext = os.path.splitext(input_path)[1].lower()
    images = []
    temp_dir = "temp_pages"
    os.makedirs(temp_dir, exist_ok=True)

    if ext == ".pdf":
        print("Converting PDF to images...")
        doc = fitz.open(input_path)
        zoom = dpi / 72
        mat = fitz.Matrix(zoom, zoom)

        for i, page in enumerate(doc):
            pix = page.get_pixmap(matrix=mat)
            path = os.path.join(temp_dir, f"page_{i+1}.png")
            pix.save(path)
            images.append(path)
        
        doc.close()
    else:
        images.append(input_path)

    return images


def process_single_page(args):
    """Process a single page - designed for parallel execution"""
    idx, img_path, base_name, out_dir, device_id = args
    
    print(f"[Thread {idx}] Processing: {img_path}")
    
    # Set CUDA device for this thread
    if torch.cuda.is_available():
        os.environ["CUDA_VISIBLE_DEVICES"] = str(device_id)
        device = torch.device("cuda")
    else:
        device = torch.device("cpu")
    
    # Create model instance for this thread
    model = RRDBNet(
        num_in_ch=3,
        num_out_ch=3,
        num_feat=64,
        num_block=23,
        num_grow_ch=32,
        scale=4
    )
    
    upsampler = RealESRGANer(
        scale=4,
        model_path="weights/RealESRGAN_x4plus.pth",
        model=model,
        half=(device.type == "cuda"),
        device=device
    )
    
    # DE-GAN deblur step
    degain_out = f"temp_deg_{idx}_{os.getpid()}.png"
    
    try:
        subprocess.run(
            [sys.executable, "enhance.py", "deblur", img_path, degain_out],
            check=True,
            timeout=180,  # 3 minute timeout per page
            capture_output=True
        )
        
        img = cv2.imread(degain_out)
        if img is None:
            raise RuntimeError(f"Invalid DE-GAN output for page {idx+1}")
        
        # Real-ESRGAN upscaling
        out, _ = upsampler.enhance(img, outscale=4)
        
        page_out = os.path.join(out_dir, f"{base_name}_page_{idx+1}.png")
        cv2.imwrite(page_out, out)
        
        # Cleanup temp file
        if os.path.exists(degain_out):
            os.remove(degain_out)
        
        print(f"[Thread {idx}] ✓ Completed: {page_out}")
        return page_out
        
    except Exception as e:
        print(f"[Thread {idx}] ✗ Error: {e}")
        # Cleanup on error
        if os.path.exists(degain_out):
            os.remove(degain_out)
        raise


def main():
    if len(sys.argv) != 3:
        print("Usage: python degain_esrgan_pipeline.py <input_file> <output_png>")
        sys.exit(1)

    input_path = sys.argv[1]
    output_png = sys.argv[2]
    base_name = os.path.splitext(os.path.basename(output_png))[0]
    out_dir = os.path.dirname(output_png)

    if out_dir:
        os.makedirs(out_dir, exist_ok=True)

    print("Input:", input_path)
    print("Output base:", base_name)

    # Convert PDF to images (lower DPI for speed)
    images = convert_to_images(input_path, dpi=150)
    print(f"Images to enhance: {len(images)} pages")

    # Determine parallelization strategy
    num_gpus = torch.cuda.device_count() if torch.cuda.is_available() else 0
    num_pages = len(images)
    
    # Use parallel processing only for multi-page documents
    if num_pages > 1:
        # Limit workers based on available resources
        max_workers = min(num_pages, 2 if num_gpus > 0 else multiprocessing.cpu_count())
        print(f"Using {max_workers} parallel workers (GPUs: {num_gpus})")
        
        # Prepare arguments for parallel processing
        process_args = [
            (idx, img_path, base_name, out_dir, idx % max(num_gpus, 1))
            for idx, img_path in enumerate(images)
        ]
        
        enhanced_images = []
        
        # Process pages in parallel
        with ThreadPoolExecutor(max_workers=max_workers) as executor:
            future_to_idx = {
                executor.submit(process_single_page, args): args[0] 
                for args in process_args
            }
            
            for future in as_completed(future_to_idx):
                idx = future_to_idx[future]
                try:
                    page_out = future.result()
                    enhanced_images.append((idx, page_out))
                except Exception as e:
                    print(f"Page {idx+1} failed: {e}")
                    raise
        
        # Sort by original page order
        enhanced_images.sort(key=lambda x: x[0])
        enhanced_images = [path for _, path in enhanced_images]
        
    else:
        # Single page - process sequentially
        print("Single page detected, processing sequentially")
        device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        enhanced_images = [process_single_page((0, images[0], base_name, out_dir, 0))]

    # Rebuild multi-page PDF if needed
    if len(enhanced_images) > 1:
        pdf_out = os.path.join(out_dir, f"{base_name}.pdf")
        print(f"Building PDF with {len(enhanced_images)} pages...")
        imgs = [Image.open(p).convert("RGB") for p in enhanced_images]
        imgs[0].save(pdf_out, save_all=True, append_images=imgs[1:], optimize=True)
        print("Rebuilt PDF:", pdf_out)

    # Cleanup temp directory
    temp_dir = "temp_pages"
    if os.path.exists(temp_dir):
        for f in os.listdir(temp_dir):
            try:
                os.remove(os.path.join(temp_dir, f))
            except Exception:
                pass

    print("Pipeline complete.")


if __name__ == "__main__":
    main()