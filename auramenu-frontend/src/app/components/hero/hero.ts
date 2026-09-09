import { Component, ElementRef, Input, signal, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-hero',
  imports: [CommonModule, RouterLink],
  templateUrl: './hero.html',
  styleUrls: ['./hero.css']
})
export class Hero {
  @Input() isDarkMode = true;

  showDemoVideo = signal<boolean>(false);

  // Standard boolean instead of Signal
  isVideoPlaying = false;

  @ViewChild('demoVideo') demoVideoRef?: ElementRef<HTMLVideoElement>;

  toggleDemo(state: boolean) {
    this.showDemoVideo.set(state);
    
    if (!state) {
      this.isVideoPlaying = false;
      if (this.demoVideoRef?.nativeElement) {
        this.demoVideoRef.nativeElement.pause();
        this.demoVideoRef.nativeElement.currentTime = 0;
      }
    }
  }

  playVideo() {
    this.isVideoPlaying = true;
    
    setTimeout(() => {
      if (this.demoVideoRef?.nativeElement) {
        this.demoVideoRef.nativeElement.play().catch((err) => {
          console.warn('Autoplay prevented or video load error:', err);
        });
      }
    }, 50);
  }
}